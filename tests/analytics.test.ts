import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { db } from "../server/db";
import { gateAnalytics } from "../server/gate-analytics";
import { startTest, saveTest, submitTest, practiceAnswer } from "../server/gate";
const users: string[] = [];
async function learner() {
  const id = `analytics-${randomUUID()}`;
  users.push(id);
  await db.user.create({
    data: { id, name: "Analytics fixture", email: `${id}@example.test`, profile: { create: {} } },
  });
  return id;
}
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});
it("calculates completed, unanswered, negative marks and historical scores from persisted results only", async () => {
  const user = await learner();
  const other = await learner();
  const empty = await gateAnalytics(user);
  expect(empty.completedTests).toBe(0);
  expect(empty.latestScore).toBeNull();
  expect(empty.examSummary).toMatchObject({ correct: 0, incorrect: 0, unanswered: 0, net: 0 });
  const first = await startTest(user, "demo-timer");
  await saveTest(
    user,
    first.id,
    {
      "demo-cs-001": { answer: [0], timeSeconds: 30 },
      "demo-cs-018": { answer: 0, timeSeconds: 10 },
    },
    [],
    0,
    [],
  );
  expect((await gateAnalytics(user)).completedTests).toBe(0);
  await submitTest(user, first.id);
  const one = await gateAnalytics(user);
  expect(one.examSummary).toMatchObject({
    correct: 1,
    incorrect: 1,
    unanswered: 1,
    averageSeconds: 20,
  });
  expect(one.examSummary.net).toBeCloseTo(2 / 3);
  expect(one.examSummary.deductions).toBeCloseTo(1 / 3);
  expect(one.latestScore).toBeCloseTo(2 / 3);
  const second = await startTest(user, "demo-timer");
  await saveTest(user, second.id, { "demo-cs-001": { answer: [1], timeSeconds: 20 } }, [], 0, []);
  await submitTest(user, second.id);
  const active = await startTest(user, "demo-timer");
  expect(active.submittedAt).toBeNull();
  await Promise.all([submitTest(user, first.id), submitTest(user, second.id)]);
  const summary = await gateAnalytics(user);
  expect(summary.completedTests).toBe(2);
  expect(summary.activeTests).toBe(1);
  expect(summary.latestScore).toBe(1);
  expect(summary.examSummary).toMatchObject({ correct: 2, incorrect: 1, unanswered: 3 });
  expect(summary.examSummary.net).toBeCloseTo(5 / 3);
  expect(summary.subjects.reduce((s, r) => s + r.correct, 0)).toBe(2);
  expect(summary.topics.reduce((s, r) => s + r.unanswered, 0)).toBe(3);
  await db.$disconnect();
  expect((await gateAnalytics(user)).examSummary).toEqual(summary.examSummary);
  expect((await gateAnalytics(other)).completedTests).toBe(0);
});
it("mastery uses independent distinct evidence and improves on a corrected retry without extra evidence", async () => {
  const user = await learner();
  await practiceAnswer(user, "demo-cs-001", [0], 120, randomUUID());
  let result = await gateAnalytics(user);
  expect(result.mastery[0]).toMatchObject({
    attempted: 1,
    correct: 0,
    mastery: 0,
    confidence: 0.05,
  });
  const request = randomUUID();
  await practiceAnswer(user, "demo-cs-001", [1], 120, request);
  await practiceAnswer(user, "demo-cs-001", [1], 120, request);
  result = await gateAnalytics(user);
  expect(result.mastery[0]).toMatchObject({
    attempted: 2,
    correct: 1,
    mastery: 81,
    confidence: 0.05,
    averageTime: 120,
  });
  // 70% accuracy + 20% * (1/20 evidence) + 10% speed = 81 for the latest distinct answer.
  expect(result.attempts).toHaveLength(2);
});
it("zero-question legacy results are represented without division by zero", async () => {
  const user = await learner();
  await db.gateTestAttempt.create({
    data: {
      userId: user,
      testId: "demo-timer",
      snapshot: [],
      result: [],
      expiresAt: new Date(),
      submittedAt: new Date(),
      score: 0,
      maxScore: 0,
    },
  });
  const result = await gateAnalytics(user);
  expect(result.completedTests).toBe(1);
  expect(result.examSummary.net).toBe(0);
  expect(result.subjects).toEqual([]);
});
