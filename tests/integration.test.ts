import "dotenv/config";
import { randomUUID } from "node:crypto";
import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { db } from "../server/db";
import { enroll, completeLesson, submitQuiz } from "../server/learning";
import {
  practiceAnswer,
  startTest,
  saveTest,
  submitTest,
  type SnapshotQuestion,
} from "../server/gate";
import { validateImport } from "../server/imports";
import { consumeLimit } from "../server/rate-limit";
const userId = `test-${randomUUID()}`;
describe("Database-backed learning flows", () => {
  beforeAll(async () => {
    await db.user.create({
      data: {
        id: userId,
        name: "Integration learner",
        email: `${userId}@example.test`,
        profile: { create: {} },
      },
    });
  });
  afterAll(async () => {
    await db.user.delete({ where: { id: userId } });
    await db.$disconnect();
  });
  it("requires enrollment and grants lesson XP only once", async () => {
    await expect(completeLesson(userId, "python-foundations-1")).rejects.toThrow("Enroll");
    await enroll(userId, "python-foundations");
    await enroll(userId, "python-foundations");
    await completeLesson(userId, "python-foundations-1");
    await completeLesson(userId, "python-foundations-1");
    expect(await db.enrollment.count({ where: { userId } })).toBe(1);
    expect(await db.xPTransaction.count({ where: { userId, event: "LESSON" } })).toBe(1);
  });
  it("requires passing quizzes and issues a certificate after the full curriculum", async () => {
    await enroll(userId, "sql-data-foundations");
    await completeLesson(userId, "sql-data-foundations-1");
    await expect(completeLesson(userId, "sql-data-foundations-quiz")).rejects.toThrow("Pass");
    const quiz = await db.quiz.findUniqueOrThrow({
      where: { lessonId: "sql-data-foundations-quiz" },
      include: { questions: { orderBy: { position: "asc" } } },
    });
    const failed = await submitQuiz(userId, quiz.id, [0, 0]);
    expect(failed.passed).toBe(false);
    await completeLesson(userId, "sql-data-foundations-2");
    await completeLesson(userId, "sql-data-foundations-3");
    const passed = await submitQuiz(
      userId,
      quiz.id,
      quiz.questions.map((q) => q.correct),
    );
    expect(passed.passed).toBe(true);
    expect(await db.certificate.count({ where: { userId } })).toBe(1);
    await submitQuiz(
      userId,
      quiz.id,
      quiz.questions.map((q) => q.correct),
    );
    expect(await db.certificate.count({ where: { userId } })).toBe(1);
  });
  it("deduplicates answer requests, stores mistakes and updates mastery", async () => {
    const requestId = randomUUID();
    await practiceAnswer(userId, "practice-3", [0], 30, requestId);
    await practiceAnswer(userId, "practice-3", [0], 30, requestId);
    expect(await db.gateQuestionAttempt.count({ where: { userId, requestId } })).toBe(1);
    expect(await db.gateMistake.count({ where: { userId } })).toBe(1);
    const mastery = await db.gateTopicMastery.findUniqueOrThrow({
      where: { userId_topicId: { userId, topicId: "paging" } },
    });
    expect(mastery.attempted).toBe(1);
    expect(mastery.correct).toBe(0);
  });
  it("snapshots tests, enforces ownership and preserves idempotent submission", async () => {
    const a = await startTest(userId, "diagnostic");
    expect((await startTest(userId, "diagnostic")).id).toBe(a.id);
    const q = (a.snapshot as unknown as SnapshotQuestion[])[0];
    await expect(saveTest("wrong-user", a.id, {}, [])).rejects.toThrow("not found");
    await saveTest(
      userId,
      a.id,
      {
        [q.id]: { answer: q.type === "NAT" ? q.numericAnswer : q.correctOptions, timeSeconds: 25 },
      },
      [q.id],
    );
    const finished = await submitTest(userId, a.id);
    expect(finished.submittedAt).not.toBeNull();
    expect(finished.score).toBe(q.marks);
    expect((await submitTest(userId, a.id)).score).toBe(q.marks);
    expect(await db.xPTransaction.count({ where: { userId, event: "TEST" } })).toBe(1);
    await expect(saveTest(userId, a.id, {}, [])).rejects.toThrow("already submitted");
  });
  it("rejects writes after the server deadline", async () => {
    const a = await startTest(userId, "mixed-practice");
    await db.gateTestAttempt.update({
      where: { id: a.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(saveTest(userId, a.id, {}, [])).rejects.toThrow("expired");
    expect((await submitTest(userId, a.id)).score).toBe(0);
  });
  it("detects duplicate import text without overwriting", async () => {
    const q = await db.gateQuestion.findUniqueOrThrow({ where: { id: "practice-3" } });
    const results = await validateImport([{ ...q, text: "  " + q.text + "  " }]);
    expect(results[0].valid).toBe(false);
    expect(results[0].error).toContain("Duplicate");
  });
  it("enforces a shared atomic rate limit under concurrent requests", async () => {
    const responses = await Promise.all(
      Array.from({ length: 8 }, () => consumeLimit(`test:${userId}`, { window: 60, max: 3 })),
    );
    expect(responses.filter((r) => r.allowed)).toHaveLength(3);
    expect(responses.filter((r) => !r.allowed).every((r) => (r.retryAfter ?? 0) > 0)).toBe(true);
  });
});
