import "dotenv/config";
import { db } from "../server/db";
import { runExpirationBatch } from "../server/maintenance";
import { logger } from "../server/errors";
try {
  const sweep = await runExpirationBatch();
  console.log(JSON.stringify({ event: "gate-expiration", ...sweep }));
  if (sweep.failed) process.exitCode = 1;
  const now = new Date();
  const [limits, sessions, tokens] = await db.$transaction([
    db.rateLimit.deleteMany({ where: { expiresAt: { lt: now } } }),
    db.session.deleteMany({ where: { expiresAt: { lt: now } } }),
    db.verification.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);
  console.log(
    `Expired records removed: ${limits.count} limits, ${sessions.count} sessions, ${tokens.count} verification tokens.`,
  );
} catch (error) {
  logger.error("maintenance", error);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
