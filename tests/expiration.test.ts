import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { db } from "../server/db";
import { startTest, saveTest, submitTest, finalizeExpiredAttempt } from "../server/gate";
import { runExpirationBatch } from "../server/maintenance";

const users: string[] = [];
async function learner() {
  const id = `expiration-${randomUUID()}`;
  users.push(id);
  await db.user.create({
    data: { id, name: "Expiration test", email: `${id}@example.test`, profile: { create: {} } },
  });
  return id;
}
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});
it("finalizes closed-browser saved MCQ/MSQ/NAT exactly like manual scoring and once only", async () => {
  const manualUser = await learner();
  const expiredUser = await learner();
  const manual = await startTest(manualUser, "demo-workflow");
  const expired = await startTest(expiredUser, "demo-workflow");
  const answers = {
    "demo-cs-001": { answer: [0], timeSeconds: 9 },
    "demo-cs-002": { answer: [0], timeSeconds: 12 },
    "demo-cs-018": { answer: 0, timeSeconds: 13 },
    "demo-cs-012": { answer: -2, timeSeconds: 14 },
    "demo-cs-009": { answer: 0.501, timeSeconds: 15 },
    "demo-cs-031": { answer: [2], timeSeconds: 16 },
  };
  await saveTest(manualUser, manual.id, answers, [], 0, []);
  await saveTest(expiredUser, expired.id, answers, [], 0, []);
  expect((await finalizeExpiredAttempt(expiredUser, expired.id)).submittedAt).toBeNull();
  const expected = await submitTest(manualUser, manual.id);
  await db.gateTestAttempt.update({
    where: { id: expired.id },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  const report = await runExpirationBatch(200);
  expect(report.failed).toBe(0);
  const actual = await db.gateTestAttempt.findUniqueOrThrow({ where: { id: expired.id } });
  expect(actual.submissionReason).toBe("EXPIRED");
  expect(actual.result).toEqual(expected.result);
  expect(actual.score).toBeCloseTo(5 - 1 / 3);
  expect(actual.answers).toEqual(answers);
  await expect(saveTest(expiredUser, expired.id, {}, [], 1, [])).rejects.toThrow(
    "already submitted",
  );
  await Promise.all([
    submitTest(expiredUser, expired.id),
    finalizeExpiredAttempt(expiredUser, expired.id),
  ]);
  expect(
    await db.xPTransaction.count({
      where: { userId: expiredUser, event: "TEST", reference: expired.id },
    }),
  ).toBe(1);
  expect(
    await db.notification.count({
      where: { userId: expiredUser, href: `/gate/results/${expired.id}` },
    }),
  ).toBe(1);
  expect(await db.gateQuestionAttempt.count({ where: { userId: expiredUser, mode: "EXAM" } })).toBe(
    Object.keys(answers).length,
  );
  expect(
    (await db.maintenanceJob.findUniqueOrThrow({ where: { id: "gate-expiration" } })).succeededAt,
  ).not.toBeNull();
});
it("rejects overdue saves before a worker sweep and never finalizes another student's attempt", async () => {
  const user = await learner();
  const attempt = await startTest(user, "demo-timer");
  await db.gateTestAttempt.update({
    where: { id: attempt.id },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  await expect(saveTest(user, attempt.id, {}, [], 0, [])).rejects.toThrow("expired");
  await expect(finalizeExpiredAttempt("another-user", attempt.id)).rejects.toThrow("not found");
  const finished = await startTest(user, "demo-timer");
  expect(finished.id).toBe(attempt.id);
  expect(finished.submittedAt).not.toBeNull();
  expect(finished.score).toBe(0);
});
