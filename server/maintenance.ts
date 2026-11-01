import { db } from "./db";
import { finalizeExpiredAttempt } from "./gate";
import { logger } from "./errors";

export async function runExpirationBatch(batchSize = 50) {
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 200)
    throw new Error("Invalid expiration batch size");
  const startedAt = new Date();
  await db.maintenanceJob.upsert({
    where: { id: "gate-expiration" },
    create: { id: "gate-expiration", startedAt, runs: 1 },
    update: { startedAt, finishedAt: null, runs: { increment: 1 } },
  });
  const due = await db.gateTestAttempt.findMany({
    where: { submittedAt: null, expiresAt: { lte: startedAt } },
    orderBy: [{ expiresAt: "asc" }, { id: "asc" }],
    take: batchSize,
    select: { id: true, userId: true },
  });
  let processed = 0;
  let failed = 0;
  for (const attempt of due) {
    try {
      await finalizeExpiredAttempt(attempt.userId, attempt.id);
      processed++;
    } catch (error) {
      failed++;
      logger.error("gate-expiration-attempt", error);
    }
  }
  const finishedAt = new Date();
  await db.maintenanceJob.update({
    where: { id: "gate-expiration" },
    data: { processed, failed, finishedAt, ...(failed === 0 ? { succeededAt: finishedAt } : {}) },
  });
  const remaining = await db.gateTestAttempt.count({
    where: { submittedAt: null, expiresAt: { lte: new Date() } },
  });
  return { processed, failed, remaining, finishedAt };
}
