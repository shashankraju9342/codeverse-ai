import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../server/db";
import { enroll, completeLesson, submitQuiz, awardCourseCompletion } from "../server/learning";
import { submitExercise, exerciseSolution } from "../server/course-exercises";
import { courseRequirements, learningRecommendations } from "../server/course-progress";
import { moduleQuality, changeModuleStatus } from "../server/course-quality";
import { transaction } from "../server/transactions";
import { evaluateQuestion, normalizeExerciseResponse } from "../lib/course-assessment";
import { accountExport } from "../server/account-data";
if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error("Use the isolated restoration database for course tests.");
const user = "course-test-" + randomUUID(),
  other = "course-test-" + randomUUID();
const fixtureCourse = "course-fixture-" + randomUUID();
beforeAll(async () => {
  for (const id of [user, other])
    await db.user.create({
      data: { id, name: "Course fixture", email: id + "@example.test", profile: { create: {} } },
    });
});
afterAll(async () => {
  await db.auditLog.deleteMany({ where: { userId: { in: [user, other] } } });
  await db.user.deleteMany({ where: { id: { in: [user, other] } } });
  await db.course.deleteMany({ where: { id: fixtureCourse } });
  await db.$disconnect();
});
it("publishes substantive ordered Python and Java modules, not placeholder courses", async () => {
  for (const [id, articles, questions] of [
    ["python-values", 5, 12],
    ["java-values", 3, 8],
  ] as const) {
    const { module, issues } = await moduleQuality(id);
    expect(issues).toEqual([]);
    expect(module.status).toBe("PUBLISHED");
    expect(module.lessons.filter((l) => l.type === "ARTICLE")).toHaveLength(articles);
    expect(module.lessons.map((l) => l.position)).toEqual(
      Array.from({ length: articles + 1 }, (_, i) => i),
    );
    expect(module.lessons.at(-1)?.quiz?.questions).toHaveLength(questions);
  }
  expect(
    await db.course.count({
      where: { slug: { in: ["c-programming", "cpp-programming"] }, published: false },
    }),
  ).toBe(2);
});
it("persists drafts, prevents premature completion, isolates ownership and deduplicates requests", async () => {
  const exercise = "python-values-assignment-exercise-1";
  await expect(submitExercise(user, exercise, "", "360", true, randomUUID())).rejects.toThrow(
    "Enroll",
  );
  await enroll(user, "python-foundations");
  await expect(completeLesson(user, "python-values-assignment")).rejects.toThrow(
    "required exercises",
  );
  const request = randomUUID();
  const draft = await submitExercise(user, exercise, "# my trace", "9", false, request);
  expect(draft.status).toBe("DRAFT");
  expect((await submitExercise(user, exercise, "# my trace", "9", false, request)).id).toBe(
    draft.id,
  );
  await expect(submitExercise(user, exercise, "# my trace", "9", true, request)).rejects.toThrow(
    "conflict",
  );
  const failed = await submitExercise(user, exercise, "", "9", true, randomUUID());
  expect(failed.status).toBe("FAILED");
  expect(await learningRecommendations(user, "python-foundations")).toHaveLength(1);
  await expect(exerciseSolution(user, exercise)).rejects.toThrow("Pass");
  const passId = randomUUID();
  const passed = await Promise.all(
    [1, 2].map(() => submitExercise(user, exercise, "", "360", true, passId)),
  );
  expect(passed[0].id).toBe(passed[1].id);
  expect(await db.exerciseSubmission.count({ where: { userId: user, requestId: passId } })).toBe(1);
  expect((await exerciseSolution(user, exercise)).referenceSolution).toContain("print(total)");
  await enroll(other, "python-foundations");
  await expect(exerciseSolution(other, exercise)).rejects.toThrow("Pass");
  expect(await learningRecommendations(user, "python-foundations")).toHaveLength(0);
  expect((await courseRequirements(user, "python-foundations")).resumeLessonId).toBe(
    "python-values-assignment",
  );
});
it("grades each supported format with exact MSQ matching and finite numeric inputs", () => {
  expect(normalizeExerciseResponse("FIX_BUG", "total=price*quantity")).toBe(
    normalizeExerciseResponse("FIX_BUG", "total = price * quantity"),
  );
  expect(normalizeExerciseResponse("FIX_BUG", 'Stringname="Ada";')).not.toBe(
    normalizeExerciseResponse("FIX_BUG", 'String name = "Ada";'),
  );
  expect(normalizeExerciseResponse("FIX_BUG", '"a b"')).not.toBe(
    normalizeExerciseResponse("FIX_BUG", '"ab"'),
  );
  const base = { kind: "MSQ", options: ["a", "b", "c"], correct: 0, answerKey: [0, 2], marks: 1 };
  expect(evaluateQuestion(base, [2, 0])).toBe(true);
  expect(evaluateQuestion(base, [0])).toBe(false);
  expect(evaluateQuestion(base, [0, 0])).toBe(false);
  expect(() => evaluateQuestion(base, [7])).toThrow();
  const numeric = {
    ...base,
    kind: "NUMERIC",
    options: [],
    answerKey: { value: 3.5, tolerance: 0.01 },
  };
  expect(evaluateQuestion(numeric, "3.505")).toBe(true);
  expect(evaluateQuestion(numeric, "3.6")).toBe(false);
  expect(() => evaluateQuestion(numeric, "Infinity")).toThrow();
  expect(() => evaluateQuestion(numeric, "")).toThrow();
  expect(
    evaluateQuestion({ ...base, kind: "SHORT", options: [], answerKey: ["set"] }, " SET "),
  ).toBe(true);
  expect(
    evaluateQuestion({ ...base, kind: "TRUE_FALSE", options: ["True", "False"], correct: 1 }, 1),
  ).toBe(true);
});
it("requires assessed work and project approval, persists results, and withholds partial-course certificates", async () => {
  for (const courseId of ["python-foundations", "java-programming"]) {
    await enroll(user, courseId);
    const lessons = await db.lesson.findMany({
      where: { module: { courseId } },
      include: {
        exercises: true,
        quiz: { include: { questions: { orderBy: { position: "asc" } } } },
      },
      orderBy: { position: "asc" },
    });
    for (const l of lessons) {
      for (const e of l.exercises.filter((e) => e.required)) {
        const submission = await submitExercise(
          user,
          e.id,
          e.evaluationMode === "REVIEW" ? "# Synthetic assessed-work fixture" : "",
          e.acceptedAnswers[0] ?? "",
          true,
          randomUUID(),
        );
        if (e.evaluationMode === "REVIEW") {
          expect(submission.status).toBe("PENDING_REVIEW");
          await expect(completeLesson(user, l.id)).rejects.toThrow("required exercises");
          // Seed reviewed fixture state here; Python module tests exercise the actual review handler.
          await db.exerciseSubmission.update({
            where: { id: submission.id },
            data: {
              status: "PASSED",
              reviewedAt: new Date(),
              feedback: "Synthetic reviewer-approved fixture, not code execution.",
            },
          });
        } else expect(submission.status).toBe("PASSED");
      }
      if (l.quiz) {
        const answers = l.quiz.questions.map((q) =>
          q.kind === "MSQ"
            ? (q.answerKey as number[])
            : q.kind === "NUMERIC"
              ? (q.answerKey as { value: number }).value
              : !q.options.length
                ? (q.answerKey as string[])[0]
                : q.correct,
        );
        expect((await submitQuiz(user, l.quiz.id, answers)).percent).toBe(100);
      } else await completeLesson(user, l.id);
    }
    const before = await courseRequirements(user, courseId);
    expect(before.percent).toBeLessThan(100);
    const projects = await db.project.findMany({ where: { module: { courseId } } });
    for (const project of projects)
      await db.projectSubmission.create({
        data: {
          userId: user,
          projectId: project.id,
          milestones: [0, 1, 2, 3],
          description: "Disposable rubric-tested project fixture.",
          submittedAt: new Date(),
        },
      });
    expect((await courseRequirements(user, courseId)).percent).toBe(before.percent);
    for (const project of projects)
      await db.projectSubmission.update({
        where: { userId_projectId: { userId: user, projectId: project.id } },
        data: {
          approved: true,
          reviewedAt: new Date(),
          feedback: "Fixture passes each required rubric criterion.",
        },
      });
    await transaction((tx) => awardCourseCompletion(tx, user, courseId));
    expect((await courseRequirements(user, courseId)).percent).toBe(100);
    expect((await courseRequirements(user, courseId)).eligible).toBe(false);
    expect(await db.certificate.count({ where: { userId: user, courseId } })).toBe(0);
  }
  await db.$disconnect();
  expect((await courseRequirements(user, "java-programming")).completedModules).toBe(1);
});
it("saves code for human review without fabricated execution results and includes own work in export", async () => {
  const review = await submitExercise(
    user,
    "python-values-logic-exercise-2",
    "def valid_booking(count, seats):\n    return 1 <= count <= seats",
    "",
    true,
    randomUUID(),
  );
  expect(review.status).toBe("PENDING_REVIEW");
  expect(review.feedback).toContain("not executed");
  let json = "";
  for await (const part of accountExport(user)) json += part;
  const exported = JSON.parse(json);
  expect(exported.exerciseSubmissions.some((s: { id: string }) => s.id === review.id)).toBe(true);
  expect(json).not.toContain("acceptedAnswers");
  expect(json).not.toContain("referenceSolution");
});
it("blocks shallow publication and awards complete curricula once without changing old certificates", async () => {
  const category = await db.category.findFirstOrThrow();
  await db.course.create({
    data: {
      id: fixtureCourse,
      slug: fixtureCourse,
      title: "Disposable completion fixture",
      subtitle: "Fixture only",
      description: "Fixture only",
      categoryId: category.id,
      skills: [],
      outcomes: [],
      requirements: [],
      durationMinutes: 1,
      published: true,
      curriculumState: "COMPLETE",
      curriculumVersion: 2,
      modules: {
        create: {
          id: fixtureCourse + "-m",
          title: "Fixture",
          position: 0,
          lessons: {
            create: {
              id: fixtureCourse + "-l",
              title: "Fixture",
              content: "Fixture only",
              position: 0,
            },
          },
        },
      },
    },
  });
  await expect(changeModuleStatus(user, fixtureCourse + "-m", "PUBLISHED")).rejects.toThrow(
    "review",
  );
  await changeModuleStatus(user, fixtureCourse + "-m", "REVIEW");
  await expect(changeModuleStatus(user, fixtureCourse + "-m", "PUBLISHED")).rejects.toThrow(
    "objectives",
  );
  // Completion fixture has deliberately minimal content; publication rejection was tested above.
  await db.module.update({ where: { id: fixtureCourse + "-m" }, data: { status: "PUBLISHED" } });
  await db.lesson.update({ where: { id: fixtureCourse + "-l" }, data: { status: "PUBLISHED" } });
  await enroll(user, fixtureCourse);
  await completeLesson(user, fixtureCourse + "-l");
  await completeLesson(user, fixtureCourse + "-l");
  expect(await db.certificate.count({ where: { userId: user, courseId: fixtureCourse } })).toBe(1);
  expect(
    await db.xPTransaction.count({
      where: { userId: user, event: "COURSE", reference: fixtureCourse },
    }),
  ).toBe(1);
});
