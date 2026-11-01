import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { hashPassword } from "better-auth/crypto";
import { db } from "../server/db";
import { accountExport, deleteAccount } from "../server/account-data";
import { startTest, saveTest, submitTest } from "../server/gate";
import { enroll, completeLesson } from "../server/learning";
if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error(
    "Run account deletion tests with npm run day3 -- test in the isolated restored database.",
  );
const users: string[] = [];
const password = "Privacy-Test-2026!";
async function learner() {
  const id = `privacy-${randomUUID()}`;
  users.push(id);
  await db.user.create({
    data: {
      id,
      name: "Privacy fixture",
      email: `${id}@example.test`,
      emailVerified: true,
      profile: { create: {} },
      accounts: {
        create: {
          id: randomUUID(),
          accountId: id,
          providerId: "credential",
          password: await hashPassword(password),
        },
      },
    },
  });
  return id;
}
async function exported(userId: string) {
  let text = "";
  for await (const part of accountExport(userId)) text += part;
  return { text, data: JSON.parse(text) };
}
afterAll(async () => {
  await db.subscription.deleteMany({ where: { userId: { in: users } } });
  await db.auditLog.deleteMany({ where: { userId: { in: users } } });
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});
it("exports complete paged personal records without secrets, foreign data or active exam keys", async () => {
  const user = await learner();
  const foreign = await learner();
  await enroll(user, "python-foundations");
  await completeLesson(user, "python-foundations-1");
  await db.notification.createMany({
    data: Array.from({ length: 601 }, (_, i) => ({
      userId: user,
      title: `Own notice ${i}`,
      href: "/dashboard",
    })),
  });
  await db.notification.create({
    data: { userId: foreign, title: "FOREIGN_PRIVATE_VALUE", href: "/dashboard" },
  });
  await db.session.create({
    data: {
      id: randomUUID(),
      userId: user,
      token: "PRIVATE_SESSION_SECRET",
      expiresAt: new Date(Date.now() + 60000),
    },
  });
  await db.verification.create({
    data: {
      id: randomUUID(),
      identifier: "PRIVATE_RESET_SECRET",
      value: user,
      expiresAt: new Date(Date.now() + 60000),
    },
  });
  const exam = await startTest(user, "demo-timer");
  await saveTest(user, exam.id, { "demo-cs-001": { answer: [1], timeSeconds: 10 } }, [], 0, []);
  const first = await exported(user);
  expect(first.data.account.id).toBe(user);
  expect(first.data.enrollments).toHaveLength(1);
  expect(first.data.learningProgress).toHaveLength(1);
  expect(first.data.notifications.length).toBeGreaterThanOrEqual(601);
  expect(new Set(first.data.notifications.map((r: { id: string }) => r.id)).size).toBe(
    first.data.notifications.length,
  );
  expect(first.data.examAttempts[0].answers).toEqual({
    "demo-cs-001": { answer: [1], timeSeconds: 10 },
  });
  for (const value of [
    "PRIVATE_SESSION_SECRET",
    "PRIVATE_RESET_SECRET",
    "FOREIGN_PRIVATE_VALUE",
    '"password"',
    '"accessToken"',
    '"correctOptions"',
    '"snapshot"',
  ])
    expect(first.text).not.toContain(value);
  await submitTest(user, exam.id);
  const completed = await exported(user);
  expect(completed.data.examAttempts[0].score).toBe(1);
  expect(completed.data.mastery).toHaveLength(1);
});
it("exports empty collections correctly", async () => {
  const user = await learner();
  const { data } = await exported(user);
  expect(data.examAttempts).toEqual([]);
  expect(data.learningProgress).toEqual([]);
  expect(data.mastery).toEqual([]);
});
it("deletion requires current password and exact confirmation then removes owned records and sessions only", async () => {
  const courseCount = await db.course.count();
  const user = await learner();
  const other = await learner();
  await enroll(user, "python-foundations");
  await completeLesson(user, "python-foundations-1");
  const exam = await startTest(user, "demo-timer");
  await saveTest(user, exam.id, { "demo-cs-001": { answer: [0], timeSeconds: 10 } }, [], 0, []);
  await submitTest(user, exam.id);
  await db.session.create({
    data: {
      id: randomUUID(),
      token: randomUUID(),
      userId: user,
      expiresAt: new Date(Date.now() + 60000),
    },
  });
  await db.verification.create({
    data: {
      id: randomUUID(),
      identifier: "private-test-token",
      value: user,
      expiresAt: new Date(Date.now() + 60000),
    },
  });
  await db.conversation.create({
    data: { userId: user, title: "Private", messages: [{ content: "private text" }] },
  });
  const plan = await db.gateStudyPlan.create({
    data: {
      userId: user,
      examDate: new Date(),
      dailyMinutes: 30,
      targetScore: 60,
      tasks: { create: { title: "Private task", dueAt: new Date(), minutes: 30 } },
    },
  });
  await expect(deleteAccount(user, password, "DELETE")).rejects.toMatchObject({ status: 400 });
  await expect(
    deleteAccount(user, "Incorrect-password!", "DELETE MY ACCOUNT"),
  ).rejects.toMatchObject({ status: 403 });
  expect(await db.user.count({ where: { id: user } })).toBe(1);
  expect(await deleteAccount(user, password, "DELETE MY ACCOUNT")).toEqual({ deleted: true });
  for (const query of [
    db.user.count({ where: { id: user } }),
    db.account.count({ where: { userId: user } }),
    db.session.count({ where: { userId: user } }),
    db.enrollment.count({ where: { userId: user } }),
    db.lessonProgress.count({ where: { userId: user } }),
    db.gateTestAttempt.count({ where: { userId: user } }),
    db.gateQuestionAttempt.count({ where: { userId: user } }),
    db.gateTopicMastery.count({ where: { userId: user } }),
    db.gateMistake.count({ where: { userId: user } }),
    db.xPTransaction.count({ where: { userId: user } }),
    db.conversation.count({ where: { userId: user } }),
    db.verification.count({ where: { value: user } }),
    db.gateStudyTask.count({ where: { planId: plan.id } }),
  ])
    expect(await query).toBe(0);
  expect(await db.user.count({ where: { id: other } })).toBe(1);
  expect(await db.course.count()).toBe(courseCount);
});
it("preserves staff, audit and billing accounts for operator review", async () => {
  const staff = await learner();
  await db.user.update({ where: { id: staff }, data: { role: "ADMIN" } });
  await expect(deleteAccount(staff, password, "DELETE MY ACCOUNT")).rejects.toMatchObject({
    status: 403,
  });
  const audited = await learner();
  await db.auditLog.create({
    data: { userId: audited, action: "FIXTURE", entity: "Fixture", entityId: "fixture" },
  });
  await expect(deleteAccount(audited, password, "DELETE MY ACCOUNT")).rejects.toMatchObject({
    status: 409,
  });
  const billed = await learner();
  await db.subscription.create({
    data: {
      userId: billed,
      externalId: randomUUID(),
      provider: "disabled-fixture",
      status: "fixture",
    },
  });
  await expect(deleteAccount(billed, password, "DELETE MY ACCOUNT")).rejects.toMatchObject({
    status: 409,
  });
});
