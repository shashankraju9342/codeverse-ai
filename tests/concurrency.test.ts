import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import pg from "pg";
import { db } from "../server/db";
import {
  startTest,
  saveTest,
  submitTest,
  finalizeExpiredAttempt,
  practiceAnswer,
} from "../server/gate";
const ids: string[] = [];
async function learner() {
  const id = `race-${randomUUID()}`;
  ids.push(id);
  await db.user.create({
    data: { id, name: "Race fixture", email: `${id}@example.test`, profile: { create: {} } },
  });
  return id;
}
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});
it("overlapping versioned saves admit one winner and never overwrite the winner with stale retries", async () => {
  for (let round = 0; round < 3; round++) {
    const user = await learner();
    const attempt = await startTest(user, "demo-timer");
    const responses = await Promise.allSettled(
      Array.from({ length: 5 }, (_, i) =>
        saveTest(
          user,
          attempt.id,
          { "demo-cs-001": { answer: [i % 2], timeSeconds: i + 1 } },
          [],
          0,
          [],
        ),
      ),
    );
    expect(responses.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of responses) if (r.status === "rejected") expect(r.reason.status).toBe(409);
    const saved = await db.gateTestAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    expect(saved.version).toBe(1);
    const winner = responses.find((r) => r.status === "fulfilled")!;
    if (winner.status === "fulfilled") expect(saved.answers).toEqual(winner.value.answers);
    await expect(saveTest(user, attempt.id, {}, [], 0, [])).rejects.toMatchObject({ status: 409 });
    await expect(saveTest(await learner(), attempt.id, {}, [], 1, [])).rejects.toMatchObject({
      status: 404,
    });
  }
});
it("manual submission, retries and expiration compete for one result and exactly one set of rewards", async () => {
  for (let round = 0; round < 3; round++) {
    const user = await learner();
    const a = await startTest(user, "demo-workflow");
    await saveTest(user, a.id, { "demo-cs-001": { answer: [1], timeSeconds: 20 } }, [], 0, []);
    await db.gateTestAttempt.update({
      where: { id: a.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        i % 2 ? submitTest(user, a.id) : finalizeExpiredAttempt(user, a.id),
      ),
    );
    expect(new Set(results.map((r) => r.submittedAt!.toISOString())).size).toBe(1);
    expect(results.every((r) => r.score === 1 && r.submissionReason === "EXPIRED")).toBe(true);
    expect(await db.gateQuestionAttempt.count({ where: { userId: user } })).toBe(1);
    expect(
      await db.xPTransaction.count({ where: { userId: user, event: "TEST", reference: a.id } }),
    ).toBe(1);
    expect(
      await db.notification.count({ where: { userId: user, href: `/gate/results/${a.id}` } }),
    ).toBe(1);
    expect(
      (await db.gateTopicMastery.findFirstOrThrow({ where: { userId: user } })).attempted,
    ).toBe(1);
    const xp = await db.xPTransaction.aggregate({
      where: { userId: user },
      _sum: { amount: true },
    });
    expect((await db.profile.findUniqueOrThrow({ where: { userId: user } })).totalXP).toBe(
      xp._sum.amount,
    );
    await expect(saveTest(user, a.id, {}, [], 1, [])).rejects.toMatchObject({ status: 409 });
  }
});
it("autosave versus manual submission either includes the accepted save or rejects it explicitly", async () => {
  for (let round = 0; round < 3; round++) {
    const user = await learner();
    const a = await startTest(user, "demo-timer");
    const [save, submission] = await Promise.allSettled([
      saveTest(user, a.id, { "demo-cs-001": { answer: [1], timeSeconds: 10 } }, [], 0, []),
      submitTest(user, a.id),
    ]);
    expect(submission.status).toBe("fulfilled");
    const result = await db.gateTestAttempt.findUniqueOrThrow({ where: { id: a.id } });
    expect(result.score).toBe(save.status === "fulfilled" ? 1 : 0);
    if (save.status === "rejected") expect(save.reason.status).toBe(409);
    expect((await submitTest(user, a.id)).result).toEqual(result.result);
  }
});
// PGlite multiplexes one backend: pg_stat_activity cannot observe another session's row lock.
it.skipIf(process.env.TEST_DB === "pglite")(
  "a save waiting on a database lock cannot bypass a deadline that expires while blocked",
  async () => {
    const user = await learner();
    const a = await startTest(user, "demo-timer");
    const lock = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await lock.connect();
    try {
      await lock.query("BEGIN");
      await lock.query('SELECT id FROM "GateTestAttempt" WHERE id=$1 FOR UPDATE', [a.id]);
      const pending = saveTest(
        user,
        a.id,
        { "demo-cs-001": { answer: [1], timeSeconds: 10 } },
        [],
        0,
        [],
      );
      const outcome = pending.then(
        () => "accepted",
        (error) => error,
      );
      let blocked = false;
      for (let i = 0; i < 100; i++) {
        const rows = await lock.query(
          "SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND query LIKE '%GateTestAttempt%'",
        );
        if (rows.rowCount) {
          blocked = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      expect(blocked).toBe(true);
      await lock.query(
        'UPDATE "GateTestAttempt" SET "expiresAt"=clock_timestamp()-interval \'1 second\' WHERE id=$1',
        [a.id],
      );
      await lock.query("COMMIT");
      expect(await outcome).toMatchObject({ status: 409 });
      const result = await finalizeExpiredAttempt(user, a.id);
      expect(result.score).toBe(0);
      expect(result.answers).toEqual({});
    } finally {
      await lock.query("ROLLBACK");
      await lock.end();
    }
  },
);
it("concurrent practice retries produce one answer, mastery update and reward", async () => {
  const user = await learner();
  const request = randomUUID();
  const attempts = await Promise.all(
    Array.from({ length: 5 }, () => practiceAnswer(user, "demo-cs-001", [1], 20, request)),
  );
  expect(new Set(attempts.map((a) => a.id)).size).toBe(1);
  expect((await db.gateTopicMastery.findFirstOrThrow({ where: { userId: user } })).attempted).toBe(
    1,
  );
});
