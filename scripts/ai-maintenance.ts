import "dotenv/config";
import { setTimeout } from "node:timers/promises";
import { cleanupCodingAgents } from "../server/ai-maintenance";
import { db } from "../server/db";
import { logger } from "../server/errors";
const controller = new AbortController();
for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => controller.abort());
try {
  do {
    try {
      console.log(JSON.stringify({ event: "ai-maintenance", ...(await cleanupCodingAgents()) }));
    } catch (e) {
      logger.error("ai-maintenance-failed", e);
      if (process.argv.includes("--once")) process.exitCode = 1;
    }
    if (process.argv.includes("--once") || controller.signal.aborted) break;
    await setTimeout(60000, undefined, { signal: controller.signal }).catch(() => {});
  } while (!controller.signal.aborted);
} finally {
  await db.$disconnect();
}
