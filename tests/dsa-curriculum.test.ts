import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { afterAll, expect, it, vi } from "vitest";
import { getQuickJS } from "quickjs-emscripten";
import { db } from "../server/db";
import {
  dsaArticles,
  dsaExercises,
  dsaModuleId,
  dsaQuizzes,
} from "../prisma/curriculum/dsa/activities";
import { seedDsaModule } from "../prisma/curriculum/dsa/seed";
import { moduleQuality, changeModuleStatus } from "../server/course-quality";
import { courseRequirements } from "../server/course-progress";
import { enroll, completeLesson, submitQuiz, awardCourseCompletion } from "../server/learning";
import { exerciseSolution, submitExercise } from "../server/course-exercises";
import { evaluateQuestion } from "../lib/course-assessment";
import { transaction } from "../server/transactions";
import { handleUserAction } from "../server/actions/user-actions";
import { handleAdminAction } from "../server/actions/admin-actions";

// Test the review handler after its session boundary; separate actions tests cover unauthorized access.
vi.mock("../server/session", () => ({
  requireAdmin: vi.fn().mockResolvedValue({ id: "reviewer", role: "ADMIN" }),
}));
if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error("Use an isolated course-test database.");
const users: string[] = [];
async function learner() {
  const id = "dsa-test-" + randomUUID();
  users.push(id);
  await db.user.create({
    data: { id, name: "DSA fixture", email: `${id}@example.test`, profile: { create: {} } },
  });
  await enroll(id, "data-structures");
  return id;
}
afterAll(async () => {
  await db.auditLog.deleteMany({ where: { userId: { in: users } } });
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});
async function source(file: string) {
  return readFile(new URL(`../prisma/curriculum/dsa/${file}.md`, import.meta.url), "utf8");
}
async function quickJS(code: string) {
  const runtime = (await getQuickJS()).newRuntime();
  runtime.setMemoryLimit(16 * 1024 * 1024);
  const deadline = Date.now() + 3000;
  runtime.setInterruptHandler(() => Date.now() > deadline);
  const context = runtime.newContext();
  try {
    const result = context.evalCode(
      `const output = []; const console = { log: (...args) => output.push(args.map(String).join(" ")) };\n${code}\nJSON.stringify(output);`,
    );
    if (result.error) {
      const error = context.dump(result.error);
      result.error.dispose();
      throw new Error(JSON.stringify(error));
    }
    const output = JSON.parse(context.dump(result.value)) as string[];
    result.value.dispose();
    return output;
  } finally {
    context.dispose();
    runtime.dispose();
  }
}
it("executes every lesson example in the actual QuickJS engine and checks documented output", async () => {
  for (const article of dsaArticles) {
    const content = await source(article.file);
    const code = content.match(/```javascript\n([\s\S]*?)```/)![1];
    const expected = content
      .match(/```text\n([\s\S]*?)```/)![1]
      .trim()
      .split("\n");
    expect(await quickJS(code)).toEqual(expected);
    for (const heading of [
      "## Concept",
      "## Worked example",
      "## State trace",
      "## Common mistakes",
      "## Practice",
      "## Takeaways",
    ])
      expect(content).toContain(heading);
    expect(content.split(/\s+/).length).toBeGreaterThan(450);
  }
});
it("verifies lower-bound invariants exhaustively on small duplicate/negative arrays and reference code", async () => {
  const code = (await source("binary")).match(/```javascript\n([\s\S]*?)```/)![1];
  const output = await quickJS(`${code}
    let checked = 0;
    function visit(a, remaining) {
      for (let target = -3; target <= 3; target += 0.5) {
        const snapshot = JSON.stringify(a);
        const p = lowerBound(a, target);
        if (p < 0 || p > a.length || a.slice(0, p).some(x => x >= target) || a.slice(p).some(x => x < target)) throw new Error('Invariant failed');
        const exact = p < a.length && a[p] === target ? p : -1;
        if (exact !== a.indexOf(target) || snapshot !== JSON.stringify(a)) throw new Error('Contract failed');
        checked++;
      }
      if (remaining) for (let x = a.length ? a[a.length - 1] : -2; x <= 2; x++) visit([...a, x], remaining - 1);
    }
    visit([], 5);
    console.log(checked);
    ${dsaExercises.linear[1].referenceSolution}
    console.log(countMatches([], 1), countMatches([2, 1, 2, 2], 2), countMatches([1], 2));
  `);
  expect(output.slice(-2)).toEqual(["3276", "0 3 0"]);
});
it("grades all new quiz keys against independently specified answers", () => {
  const answers = [
    ["0", "3", 0, "false", 2, 1],
    ["1", "-1", "1", 1, 1, "TypeError", 2, "0"],
  ];
  for (const [i, quiz] of dsaQuizzes.entries())
    for (const [j, question] of quiz.questions.entries()) {
      expect(evaluateQuestion(question, answers[i][j])).toBe(true);
      expect(
        evaluateQuestion(
          question,
          question.options.length ? (question.correct + 1) % question.options.length : "wrong",
        ),
      ).toBe(false);
    }
});
it("stores the real catalog, ordered navigation, stable IDs and quality-gated DSA content", async () => {
  const courses = await db.course.findMany({ orderBy: { slug: "asc" } });
  expect(courses.filter((c) => c.published).map((c) => [c.id, c.slug])).toEqual(
    [
      "cloud-devops",
      "data-structures",
      "gate-operating-systems",
      "java-programming",
      "machine-learning-foundations",
      "python-foundations",
      "sql-data-foundations",
      "web-foundations",
      "web-security",
    ].map((id) => [id, id]),
  );
  expect(courses.filter((c) => !c.published).map((c) => c.slug)).toEqual([
    "c-programming",
    "cpp-programming",
  ]);
  const { module, issues } = await moduleQuality(dsaModuleId);
  expect(issues).toEqual([]);
  expect(module.objectives).toHaveLength(6);
  expect(module.status).toBe("PUBLISHED");
  expect(module.lessons.map((l) => [l.position, l.id])).toEqual([
    [0, "dsa-array-search-contracts"],
    [1, "dsa-array-search-linear"],
    [2, "dsa-array-search-checkpoint"],
    [3, "dsa-array-search-binary"],
    [4, "dsa-array-search-testing"],
    [5, "dsa-array-search-assessment"],
  ]);
  expect(module.lessons.flatMap((l) => l.exercises)).toHaveLength(8);
  expect(module.lessons.flatMap((l) => l.quiz?.questions ?? [])).toHaveLength(14);
  expect(module.projects).toHaveLength(1);
});
it("preserves old completion, certificate version, lesson/quiz IDs and submissions across seed reruns", async () => {
  const userId = await learner();
  const oldDate = new Date("2026-01-01T00:00:00Z");
  const courseId = "data-structures";
  const legacy = await db.lesson.findMany({
    where: { moduleId: "data-structures-module" },
    include: { quiz: { include: { questions: true } } },
  });
  for (const lesson of legacy) {
    await db.lessonProgress.create({ data: { userId, lessonId: lesson.id, completedAt: oldDate } });
    if (lesson.quiz)
      await db.quizAttempt.create({
        data: { userId, quizId: lesson.quiz.id, answers: [2, 1], percent: 100 },
      });
  }
  await db.enrollment.update({
    where: { userId_courseId: { userId, courseId } },
    data: { completedAt: oldDate, lastLessonId: legacy[0].id },
  });
  const certificate = await db.certificate.create({
    data: { userId, courseId, studentName: "DSA fixture", curriculumVersion: 1, issuedAt: oldDate },
  });
  const progressBefore = await db.lessonProgress.findMany({ where: { userId } });
  const draft = await submitExercise(
    userId,
    "dsa-array-search-contracts-exercise-1",
    "",
    "9",
    false,
    randomUUID(),
  );
  const courseBefore = await db.course.findUniqueOrThrow({ where: { id: courseId } });
  expect(await seedDsaModule()).toEqual({ created: false, moduleId: dsaModuleId });
  expect(await seedDsaModule()).toEqual({ created: false, moduleId: dsaModuleId });
  expect(await db.course.findUnique({ where: { id: courseId } })).toEqual(courseBefore);
  expect(
    await db.lesson.findMany({
      where: { moduleId: "data-structures-module" },
      include: { quiz: { include: { questions: true } } },
    }),
  ).toEqual(legacy);
  expect(await db.lessonProgress.findMany({ where: { userId } })).toEqual(progressBefore);
  expect(await db.exerciseSubmission.findUnique({ where: { id: draft.id } })).toEqual(draft);
  await transaction((tx) => awardCourseCompletion(tx, userId, courseId));
  expect(await db.certificate.findUnique({ where: { id: certificate.id } })).toEqual(certificate);
  expect(
    (await db.enrollment.findUniqueOrThrow({ where: { userId_courseId: { userId, courseId } } }))
      .completedAt,
  ).toEqual(oldDate);
  const requirements = await courseRequirements(userId, courseId);
  expect(requirements).toMatchObject({
    done: 4,
    total: 18,
    percent: 22,
    eligible: false,
    curriculumVersion: 3,
    resumeLessonId: "dsa-array-search-contracts",
  });
});
it("gates coding and project completion on independent review and protects references", async () => {
  const userId = await learner(),
    reviewerId = await learner();
  const actionUser = { id: userId, role: "ADMIN" },
    reviewer = { id: reviewerId, role: "ADMIN" };
  const exerciseId = "dsa-array-search-testing-exercise-2";
  await expect(exerciseSolution(userId, exerciseId)).rejects.toThrow("Pass");
  await submitExercise(
    userId,
    "dsa-array-search-testing-exercise-1",
    "",
    "true,false",
    true,
    randomUUID(),
  );
  const submission = await submitExercise(
    userId,
    exerciseId,
    "// Fixture source; review behavior only",
    "",
    true,
    randomUUID(),
  );
  expect(submission.status).toBe("PENDING_REVIEW");
  await expect(completeLesson(userId, "dsa-array-search-testing")).rejects.toThrow(
    "required exercises",
  );
  await expect(
    handleAdminAction(actionUser, "admin-exercise-review", {
      id: submission.id,
      passed: true,
      feedback: "Self-review must be denied for required work.",
    }),
  ).rejects.toThrow("own submission");
  await handleAdminAction(reviewer, "admin-exercise-review", {
    id: submission.id,
    passed: true,
    feedback: "Synthetic fixture approval; verifies review gate only.",
  });
  expect((await exerciseSolution(userId, exerciseId)).referenceSolution).toContain(
    "Reviewer guide",
  );
  await completeLesson(userId, "dsa-array-search-testing");
  await expect(completeLesson(userId, "dsa-array-search-checkpoint")).rejects.toThrow(
    "Pass the quiz",
  );
  expect(
    (await submitQuiz(userId, "dsa-array-search-checkpoint", ["0", "3", 0, "false", 2, 1])).percent,
  ).toBe(100);
  const project = await db.project.findUniqueOrThrow({
    where: { slug: "dsa-search-contract-explorer" },
  });
  const body = {
    projectId: project.id,
    milestones: [0, 1, 2, 3],
    githubUrl: "https://example.test/repository",
    liveUrl: "",
    description: "Synthetic evidence to verify the submission and independent review workflow.",
    submit: true,
  };
  await expect(
    handleUserAction({ id: userId }, "project", { ...body, milestones: [0] }),
  ).rejects.toThrow("milestones");
  await handleUserAction({ id: userId }, "project", body);
  const saved = await db.projectSubmission.findUniqueOrThrow({
    where: { userId_projectId: { userId, projectId: project.id } },
  });
  expect(
    (await courseRequirements(userId, "data-structures")).modules.find((m) => m.id === dsaModuleId)
      ?.projectsDone,
  ).toBe(0);
  await expect(
    handleAdminAction(actionUser, "admin-project", {
      id: saved.id,
      approved: true,
      feedback: "Self-review must not approve this project.",
    }),
  ).rejects.toThrow("own submission");
  await handleAdminAction(reviewer, "admin-project", {
    id: saved.id,
    approved: true,
    feedback: "Synthetic rubric feedback for review gate verification.",
  });
  expect(
    (await courseRequirements(userId, "data-structures")).modules.find((m) => m.id === dsaModuleId)
      ?.projectsDone,
  ).toBe(1);
  expect(await db.certificate.count({ where: { userId } })).toBe(0);
  await expect(changeModuleStatus(reviewerId, dsaModuleId, "PUBLISHED")).rejects.toThrow("review");
  await changeModuleStatus(reviewerId, dsaModuleId, "REVIEW");
  try {
    await seedDsaModule();
    expect((await db.module.findUniqueOrThrow({ where: { id: dsaModuleId } })).status).toBe(
      "REVIEW",
    );
    await expect(exerciseSolution(userId, exerciseId)).rejects.toThrow("not found");
    expect(
      (await courseRequirements(userId, "data-structures")).modules.some(
        (m) => m.id === dsaModuleId,
      ),
    ).toBe(false);
  } finally {
    await changeModuleStatus(reviewerId, dsaModuleId, "PUBLISHED");
  }
});
