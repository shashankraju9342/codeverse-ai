import "dotenv/config";
import { randomUUID } from "node:crypto";
import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { db } from "../server/db";
import {
  practiceAnswer,
  startTest,
  saveTest,
  submitTest,
  publicQuestion,
  type SnapshotQuestion,
  type TestAnswers,
} from "../server/gate";
import { practiceQuestions } from "../server/practice-query";
import { gateDemoQuestions } from "../prisma/gate-demo";
import { questionSchema } from "../server/validation";
import { slugify } from "../lib/utils";
import { selectAdaptive } from "../lib/adaptive";
import { performanceTrend } from "../lib/gate-analytics";
import { summarizeResults, type ResultRow } from "../lib/gate";
const userId = `gate-test-${randomUUID()}`;
describe("GATE complete workflows", () => {
  beforeAll(async () => {
    await db.user.create({
      data: {
        id: userId,
        name: "GATE QA",
        email: `${userId}@example.test`,
        profile: { create: {} },
      },
    });
  });
  afterAll(async () => {
    await db.user.deleteMany({ where: { id: userId } });
    await db.$disconnect();
  });
  it("has valid demo answers for all topics and a 65-question 100-mark mock", async () => {
    expect(gateDemoQuestions).toHaveLength(75);
    expect(new Set(gateDemoQuestions.map((q) => q.topic)).size).toBe(25);
    for (const q of gateDemoQuestions)
      expect(questionSchema.safeParse({ ...q, topicId: slugify(q.topic) }).success).toBe(true);
    const a = await startTest(userId, "demo-full-cs");
    const qs = a.snapshot as unknown as SnapshotQuestion[];
    expect(qs).toHaveLength(65);
    expect(new Set(qs.map((q) => q.topicId)).size).toBe(25);
    expect(qs.reduce((s, q) => s + q.marks, 0)).toBe(100);
    for (const q of qs) {
      expect(publicQuestion(q)).not.toHaveProperty("correctOptions");
      expect(publicQuestion(q)).not.toHaveProperty("numericAnswer");
      expect(publicQuestion(q)).not.toHaveProperty("explanation");
    }
    const answers = Object.fromEntries(
      qs.map((q) => [
        q.id,
        { answer: q.type === "NAT" ? q.numericAnswer : q.correctOptions, timeSeconds: 10 },
      ]),
    ) as TestAnswers;
    await saveTest(
      userId,
      a.id,
      answers,
      [],
      0,
      qs.map((q) => q.id),
    );
    expect((await submitTest(userId, a.id)).score).toBe(100);
  });
  it("grades wrong MCQ, partial MSQ, zero/negative/decimal NAT, omitted and marked answers", async () => {
    const a = await startTest(userId, "demo-workflow");
    await saveTest(
      userId,
      a.id,
      {
        "demo-cs-001": { answer: [0], timeSeconds: 9 },
        "demo-cs-002": { answer: [0], timeSeconds: 12 },
        "demo-cs-018": { answer: 0, timeSeconds: 13 },
        "demo-cs-012": { answer: -2, timeSeconds: 14 },
        "demo-cs-009": { answer: 0.501, timeSeconds: 15 },
        "demo-cs-031": { answer: [2], timeSeconds: 16 },
        "demo-cs-032": { answer: [0, 1, 2, 3], timeSeconds: 17 },
      },
      ["demo-cs-031"],
      0,
      ["demo-cs-001"],
    );
    const done = await submitTest(userId, a.id);
    expect(done.score).toBeCloseTo(5 - 1 / 3);
    expect(done.maxScore).toBe(13);
    const summary = summarizeResults(done.result as unknown as ResultRow[]);
    expect(summary.correct).toBe(4);
    expect(summary.incorrect).toBe(3);
    expect(summary.unanswered).toBe(2);
    expect(summary.deductions).toBeCloseTo(1 / 3);
    expect((await submitTest(userId, a.id)).score).toBe(done.score);
  });
  it("persists palette state and rejects stale, foreign and invalid saves", async () => {
    const a = await startTest(userId, "demo-timer");
    const answers = { "demo-cs-001": { answer: [1], timeSeconds: 4 } };
    const saved = await saveTest(userId, a.id, answers, ["demo-cs-002"], 0, [
      "demo-cs-001",
      "demo-cs-002",
    ]);
    expect(saved.version).toBe(1);
    expect(saved.visitedIds).toContain("demo-cs-002");
    await expect(saveTest(userId, a.id, {}, [], 0, [])).rejects.toThrow("another tab");
    await expect(saveTest("foreign-user", a.id, {}, [], 1, [])).rejects.toThrow("not found");
    await expect(
      saveTest(userId, a.id, { "demo-cs-001": { answer: [8], timeSeconds: 0 } }, [], 1, []),
    ).rejects.toThrow("Invalid option");
    await expect(saveTest(userId, a.id, answers, [], 1, ["unknown"])).rejects.toThrow(
      "Unknown visited",
    );
    await db.gateTestAttempt.update({
      where: { id: a.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(saveTest(userId, a.id, {}, [], 1, [])).rejects.toThrow("expired");
    expect((await submitTest(userId, a.id)).score).toBe(1);
  });
  it("does not inflate evidence or delay a due review on repeated same-day success", async () => {
    const topicId = "paging";
    const requestId = randomUUID();
    await practiceAnswer(userId, "demo-cs-058", [0], 20, requestId);
    await expect(practiceAnswer(userId, "demo-cs-001", [0], 20, requestId)).rejects.toThrow(
      "another question",
    );
    const wrong = await db.gateTopicMastery.findUniqueOrThrow({
      where: { userId_topicId: { userId, topicId } },
    });
    await practiceAnswer(userId, "demo-cs-058", [2], 10, randomUUID());
    const first = await db.gateTopicMastery.findUniqueOrThrow({
      where: { userId_topicId: { userId, topicId } },
    });
    await practiceAnswer(userId, "demo-cs-058", [2], 10, randomUUID());
    const repeated = await db.gateTopicMastery.findUniqueOrThrow({
      where: { userId_topicId: { userId, topicId } },
    });
    expect(first.mastery).toBeGreaterThan(wrong.mastery);
    expect(repeated.confidence).toBe(first.confidence);
    expect(repeated.nextRevisionAt).toEqual(first.nextRevisionAt);
    expect(repeated.revisionCount).toBe(first.revisionCount);
    await db.gateTopicMastery.update({
      where: { id: first.id },
      data: { nextRevisionAt: new Date(Date.now() - 1000) },
    });
    await practiceAnswer(userId, "demo-cs-058", [2], 10, randomUUID());
    const revised = await db.gateTopicMastery.findUniqueOrThrow({ where: { id: first.id } });
    expect(revised.revisionCount).toBe(first.revisionCount + 1);
    expect(revised.nextRevisionAt.getTime() - Date.now()).toBeGreaterThan(2.9 * 86400000);
  });
  it("filters exact questions and keeps complete pagination with no answer-key leaks", async () => {
    const p1 = await practiceQuestions(userId, { source: "DEMO", type: "MCQ" });
    const p2 = await practiceQuestions(userId, { source: "DEMO", type: "MCQ", page: "2" });
    expect(p1.total).toBe(25);
    expect(p1.questions).toHaveLength(20);
    expect(p2.questions).toHaveLength(5);
    expect(new Set([...p1.questions, ...p2.questions].map((q) => q.id)).size).toBe(25);
    expect((await practiceQuestions(userId, { question: "demo-cs-018" })).questions[0].id).toBe(
      "demo-cs-018",
    );
    for (const q of p1.questions) expect(q).not.toHaveProperty("correctOptions");
    const smart = await practiceQuestions(userId, { count: "20" }, true);
    expect(smart.questions).toHaveLength(20);
    expect(new Set(smart.questions.map((q) => q.id)).size).toBe(20);
    expect(smart.questions.every((q) => !!q.reason)).toBe(true);
  });
});
describe("Adaptive selection and trends", () => {
  it("allocates 40/25/20/15 buckets when candidates exist and fills shortages without duplicates", () => {
    const pool = Array.from({ length: 80 }, (_, i) => ({
      id: String(i),
      topicId: String(i),
      mastery: i < 20 ? 20 : 90,
      wrong: i >= 20 && i < 40,
      due: i >= 40 && i < 60,
      unseen: i >= 60,
      recent: false,
    }));
    const rows = selectAdaptive(pool, 20);
    expect(rows.filter((q) => q.reason.includes("weak")).length).toBe(8);
    expect(rows.filter((q) => q.reason.includes("mistake")).length).toBe(5);
    expect(rows.filter((q) => q.reason.includes("due")).length).toBe(4);
    expect(rows.filter((q) => q.reason.includes("unattempted")).length).toBe(3);
    expect(new Set(selectAdaptive(pool.slice(0, 4), 20).map((q) => q.id)).size).toBe(4);
  });
  it("compares non-overlapping weeks and leaves missing history unknown", () => {
    const now = new Date("2026-10-09T12:00:00Z");
    const rows = [
      { createdAt: new Date("2026-10-08"), correct: true, timeSeconds: 20, marks: 1 },
      { createdAt: new Date("2026-09-30"), correct: false, timeSeconds: 40, marks: -1 / 3 },
    ];
    expect(performanceTrend(rows, now)).toMatchObject({ accuracyDelta: 100, secondsDelta: -20 });
    expect(performanceTrend(rows.slice(0, 1), now).accuracyDelta).toBeNull();
  });
});
