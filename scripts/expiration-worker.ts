import "dotenv/config";
import { setTimeout } from "node:timers/promises";
import { db } from "../server/db";
import { runExpirationBatch } from "../server/maintenance";
import { logger } from "../server/errors";
import { observeProcessErrors } from "../server/process-monitor";
observeProcessErrors();

const interval = Number(process.env.EXPIRATION_INTERVAL_MS ?? 60000);
if (!Number.isInteger(interval) || interval < 1000 || interval > 300000)
  throw new Error("EXPIRATION_INTERVAL_MS must be between 1000 and 300000.");
const controller = new AbortController();
for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => controller.abort());
try {
  do {
    try {
      const result = await runExpirationBatch();
      console.log(JSON.stringify({ event: "gate-expiration", ...result }));
      if (process.argv.includes("--once") && result.failed > 0) process.exitCode = 1;
    } catch (error) {
      logger.error("gate-expiration-worker", error);
      if (process.argv.includes("--once")) process.exitCode = 1;
    }
    if (process.argv.includes("--once") || controller.signal.aborted) break;
    await setTimeout(interval, undefined, { signal: controller.signal }).catch(() => {});
  } while (!controller.signal.aborted);
} finally {
  await db.$disconnect();
}
