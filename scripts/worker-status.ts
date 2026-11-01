import "dotenv/config";
import { db } from "../server/db";
try {
  const job = await db.maintenanceJob.findUnique({ where: { id: "gate-expiration" } });
  const interval = Number(process.env.EXPIRATION_INTERVAL_MS ?? 60000);
  const healthy = Boolean(
    job?.succeededAt && Date.now() - job.succeededAt.getTime() < interval * 3 && job.failed === 0,
  );
  const overdue = await db.gateTestAttempt.count({
    where: { submittedAt: null, expiresAt: { lte: new Date() } },
  });
  console.log(JSON.stringify({ healthy, overdue, job }));
  if (!healthy) process.exitCode = 1;
} finally {
  await db.$disconnect();
}
