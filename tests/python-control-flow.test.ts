import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { afterAll, expect, it, vi } from "vitest";
import { db } from "../server/db";
import {
  pythonFlowArticles,
  pythonFlowExercises,
  pythonFlowModuleId,
  pythonFlowQuestions,
  pythonFlowRoadmap,
} from "../prisma/curriculum/python/control-flow/activities";
import { seedPythonControlFlowModule } from "../prisma/curriculum/python/control-flow/seed";
import { moduleQuality, changeModuleStatus } from "../server/course-quality";
import { courseRequirements, learningRecommendations } from "../server/course-progress";
import { enroll, completeLesson, submitQuiz, awardCourseCompletion } from "../server/learning";
import { exerciseSolution, submitExercise } from "../server/course-exercises";
import { evaluateQuestion } from "../lib/course-assessment";
import { transaction } from "../server/transactions";
import { handleUserAction } from "../server/actions/user-actions";
import { handleAdminAction } from "../server/actions/admin-actions";

vi.mock("../server/session", () => ({
  requireAdmin: vi.fn().mockResolvedValue({ id: "reviewer", role: "ADMIN" }),
}));
if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error("Use an isolated course-test database.");
const users: string[] = [];
async function learner() {
  const id = "python-flow-test-" + randomUUID();
  users.push(id);
  await db.user.create({
    data: { id, name: "Python fixture", email: `${id}@example.test`, profile: { create: {} } },
  });
  await enroll(id, "python-foundations");
  return id;
}
afterAll(async () => {
  await db.auditLog.deleteMany({ where: { userId: { in: users } } });
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});

it("installs substantive lessons, twelve required exercises, assessment and a reviewed receipt extension", async () => {
  const { module, issues } = await moduleQuality(pythonFlowModuleId);
  expect(issues).toEqual([]);
  expect(module.status).toBe("PUBLISHED");
  expect(module.position).toBe(2);
  expect(module.lessons.map((l) => [l.position, l.id])).toEqual([
    [0, "python-control-flow-loops"],
    [1, "python-control-flow-functions"],
    [2, "python-control-flow-design"],
    [3, "python-control-flow-testing"],
    [4, "python-control-flow-assessment"],
  ]);
  expect(module.lessons.flatMap((l) => l.exercises)).toHaveLength(12);
  expect(module.lessons.flatMap((l) => l.exercises).filter((e) => e.required)).toHaveLength(12);
  expect(
    module.lessons.flatMap((l) => l.exercises).filter((e) => e.evaluationMode === "REVIEW"),
  ).toHaveLength(4);
  expect(module.lessons.at(-1)?.quiz?.questions).toHaveLength(12);
  expect(module.projects.map((p) => p.slug)).toEqual(["python-workshop-cli-v2"]);
  expect(
    module.lessons[2].exercises.find((e) => e.evaluationMode === "REVIEW")?.referenceSolution,
  ).toContain("def book(");
  expect(
    module.lessons[3].exercises.find((e) => e.evaluationMode === "REVIEW")?.referenceSolution,
  ).toContain("class BookingTests(unittest.TestCase)");
  expect(module.projects[0].rubric.map((s) => s.match(/\d+%/)?.[0])).toEqual([
    "40%",
    "25%",
    "20%",
    "15%",
  ]);
  for (const article of pythonFlowArticles) {
    const content = await readFile(
      new URL(`../prisma/curriculum/python/control-flow/${article.file}.md`, import.meta.url),
      "utf8",
    );
    expect(content.split(/\s+/).length).toBeGreaterThan(550);
    for (const heading of [
      "## Concept",
      "## Worked example",
      "## Common mistakes",
      "## Practice",
      "## Takeaways",
    ])
      expect(content).toContain(heading);
    expect(content).toContain("Guided:");
    expect(content).toContain("Independent:");
  }
  const course = await db.course.findUniqueOrThrow({ where: { slug: "python-foundations" } });
  expect(course.curriculumState).toBe("PARTIAL");
  expect(course.curriculumVersion).toBe(3);
  for (const title of pythonFlowRoadmap) expect(JSON.stringify(course.roadmap)).toContain(title);
  expect(
    await db.project.findUnique({ where: { slug: "python-workshop-receipt" } }),
  ).not.toBeNull();
  expect(await db.lesson.count({ where: { moduleId: "python-values" } })).toBe(6);
});

it("grades independently specified assessment answers and rejects wrong choices", () => {
  const answers = ["3", "0", 0, 1, "None", 2, 1, "0", 2, 0, "0", 1];
  pythonFlowQuestions.forEach((question, i) => {
    expect(
      evaluateQuestion(
        { ...question, answerKey: "answerKey" in question ? question.answerKey : null },
        answers[i],
      ),
    ).toBe(true);
    expect(
      evaluateQuestion(
        { ...question, answerKey: "answerKey" in question ? question.answerKey : null },
        question.options.length ? (question.correct + 1) % question.options.length : "wrong",
      ),
    ).toBe(false);
  });
});

it("preserves old work, certificate version, new drafts and editorial status on reruns", async () => {
  const userId = await learner();
  const oldDate = new Date("2026-01-01T00:00:00Z");
  const oldLessons = await db.lesson.findMany({
    where: { moduleId: { in: ["python-foundations-module", "python-values"] } },
    include: { quiz: { include: { questions: true } } },
    orderBy: { id: "asc" },
  });
  await db.lessonProgress.create({
    data: { userId, lessonId: "python-values-assignment", completedAt: oldDate },
  });
  await db.enrollment.update({
    where: { userId_courseId: { userId, courseId: "python-foundations" } },
    data: { completedAt: oldDate },
  });
  const certificate = await db.certificate.create({
    data: {
      userId,
      courseId: "python-foundations",
      studentName: "Python fixture",
      curriculumVersion: 2,
      issuedAt: oldDate,
    },
  });
  const draft = await submitExercise(
    userId,
    "python-control-flow-loops-exercise-1",
    "",
    "3,3,3,0",
    false,
    randomUUID(),
  );
  const course = await db.course.findUniqueOrThrow({ where: { id: "python-foundations" } });
  const progress = await db.lessonProgress.findMany({ where: { userId } });
  expect(await seedPythonControlFlowModule()).toEqual({
    created: false,
    moduleId: pythonFlowModuleId,
  });
  expect(await seedPythonControlFlowModule()).toEqual({
    created: false,
    moduleId: pythonFlowModuleId,
  });
  expect(await db.course.findUnique({ where: { id: course.id } })).toEqual(course);
  expect(
    await db.lesson.findMany({
      where: { moduleId: { in: ["python-foundations-module", "python-values"] } },
      include: { quiz: { include: { questions: true } } },
      orderBy: { id: "asc" },
    }),
  ).toEqual(oldLessons);
  expect(await db.lessonProgress.findMany({ where: { userId } })).toEqual(progress);
  expect(await db.exerciseSubmission.findUnique({ where: { id: draft.id } })).toEqual(draft);
  await transaction((tx) => awardCourseCompletion(tx, userId, course.id));
  expect(await db.certificate.findUnique({ where: { id: certificate.id } })).toEqual(certificate);
  expect(
    (
      await db.enrollment.findUniqueOrThrow({
        where: { userId_courseId: { userId, courseId: course.id } },
      })
    ).completedAt,
  ).toEqual(oldDate);
  const requirements = await courseRequirements(userId, course.id);
  expect(requirements.eligible).toBe(false);
  expect(requirements.resumeLessonId).toBe("python-control-flow-loops");
  expect(requirements.modules.find((m) => m.id === pythonFlowModuleId)).toMatchObject({
    total: 18,
    done: 0,
    lessons: 5,
    exercises: 12,
    projects: 1,
  });
  await changeModuleStatus(userId, pythonFlowModuleId, "REVIEW");
  try {
    await seedPythonControlFlowModule();
    expect((await db.module.findUniqueOrThrow({ where: { id: pythonFlowModuleId } })).status).toBe(
      "REVIEW",
    );
    expect(
      (await courseRequirements(userId, course.id)).modules.some(
        (m) => m.id === pythonFlowModuleId,
      ),
    ).toBe(false);
    await expect(exerciseSolution(userId, "python-control-flow-loops-exercise-1")).rejects.toThrow(
      "not found",
    );
  } finally {
    await changeModuleStatus(userId, pythonFlowModuleId, "PUBLISHED");
  }
});

it("persists failed checks and drafts, gates code on independent review, and releases references only after passing", async () => {
  const userId = await learner(),
    other = await learner();
  const exactId = "python-control-flow-loops-exercise-1",
    codeId = "python-control-flow-loops-exercise-3";
  await expect(exerciseSolution(userId, codeId)).rejects.toThrow("Pass");
  const draftRequest = randomUUID();
  const draft = await submitExercise(
    userId,
    codeId,
    "# draft implementation",
    "",
    false,
    draftRequest,
  );
  expect(draft.status).toBe("DRAFT");
  expect(
    (await submitExercise(userId, codeId, "# draft implementation", "", false, draftRequest)).id,
  ).toBe(draft.id);
  expect((await submitExercise(userId, exactId, "", "3,0,0,0", true, randomUUID())).status).toBe(
    "FAILED",
  );
  expect((await learningRecommendations(userId, "python-foundations"))[0].exerciseId).toBe(exactId);
  await submitExercise(userId, exactId, "", "3,3,3,0", true, randomUUID());
  await submitExercise(
    userId,
    "python-control-flow-loops-exercise-2",
    "",
    "index<len(requests)",
    true,
    randomUUID(),
  );
  const pending = await submitExercise(
    userId,
    codeId,
    pythonFlowExercises.loops[2].referenceSolution,
    "",
    true,
    randomUUID(),
  );
  expect(pending.status).toBe("PENDING_REVIEW");
  expect(pending.feedback).toContain("Code was not executed");
  await expect(completeLesson(userId, "python-control-flow-loops")).rejects.toThrow(
    "required exercises",
  );
  await expect(
    handleAdminAction({ id: userId, role: "ADMIN" }, "admin-exercise-review", {
      id: pending.id,
      passed: true,
      feedback: "Self approval must be rejected.",
    }),
  ).rejects.toThrow("own submission");
  await handleAdminAction({ id: other, role: "ADMIN" }, "admin-exercise-review", {
    id: pending.id,
    passed: false,
    feedback: "Fixture revision checks the review state, not code execution.",
  });
  await expect(exerciseSolution(userId, codeId)).rejects.toThrow("Pass");
  await expect(completeLesson(userId, "python-control-flow-loops")).rejects.toThrow(
    "required exercises",
  );
  const resubmitted = await submitExercise(
    userId,
    codeId,
    pythonFlowExercises.loops[2].referenceSolution,
    "",
    true,
    randomUUID(),
  );
  await handleAdminAction({ id: other, role: "ADMIN" }, "admin-exercise-review", {
    id: resubmitted.id,
    passed: true,
    feedback: "Synthetic approval to verify completion gate; no learner code was executed.",
  });
  await completeLesson(userId, "python-control-flow-loops");
  expect((await exerciseSolution(userId, codeId)).referenceSolution).toContain(
    "def process_counts",
  );
  await expect(exerciseSolution(other, codeId)).rejects.toThrow("Pass");
  expect(
    (await courseRequirements(userId, "python-foundations")).modules.find(
      (m) => m.id === pythonFlowModuleId,
    ),
  ).toMatchObject({ lessonsDone: 1, exercisesDone: 3, done: 4 });
});

it("requires a passing quiz and independent project approval without granting a full-course certificate", async () => {
  const userId = await learner(),
    reviewerId = await learner();
  const quizId = "python-control-flow-assessment";
  await expect(completeLesson(userId, quizId)).rejects.toThrow("Pass the quiz");
  const answers = ["3", "0", 0, 1, "None", 2, 1, "0", 2, 0, "0", 1];
  const nine = [...answers];
  nine[0] = "99";
  nine[1] = "99";
  nine[4] = "wrong";
  expect((await submitQuiz(userId, quizId, nine)).percent).toBe(75);
  expect((await submitQuiz(userId, quizId, answers)).percent).toBe(100);
  const body = {
    projectId: "python-workshop-cli-v2",
    milestones: [0, 1, 2, 3],
    githubUrl: "https://example.test/booking",
    liveUrl: "",
    description:
      "Synthetic fixture tests saved evidence and review workflow, without executing learner code.",
    submit: true,
  };
  await expect(
    handleUserAction({ id: userId }, "project", { ...body, milestones: [0] }),
  ).rejects.toThrow("milestones");
  await handleUserAction({ id: userId }, "project", body);
  const saved = await db.projectSubmission.findUniqueOrThrow({
    where: { userId_projectId: { userId, projectId: body.projectId } },
  });
  expect(
    (await courseRequirements(userId, "python-foundations")).modules.find(
      (m) => m.id === pythonFlowModuleId,
    )?.projectsDone,
  ).toBe(0);
  await expect(
    handleAdminAction({ id: userId, role: "ADMIN" }, "admin-project", {
      id: saved.id,
      approved: true,
      feedback: "Self approval must fail.",
    }),
  ).rejects.toThrow("own submission");
  await handleAdminAction({ id: reviewerId, role: "ADMIN" }, "admin-project", {
    id: saved.id,
    approved: true,
    feedback: "Synthetic workflow approval. Rubric category scores belong in reviewer feedback.",
  });
  expect(
    (await courseRequirements(userId, "python-foundations")).modules.find(
      (m) => m.id === pythonFlowModuleId,
    )?.projectsDone,
  ).toBe(1);
  expect(await db.certificate.count({ where: { userId } })).toBe(0);
});
