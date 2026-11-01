import { db } from "./db";
import { logger } from "./errors";
import { stopCursorRun, deleteCursorAgent, cursorStatus } from "@/services/cursor";
/** Reclaim known remote IDs after a web worker crash or interrupted cleanup. */
export async function cleanupCodingAgents() {
  const runs = cursorStatus().configured
    ? await db.codingAssistantRun.findMany({
        where: { agentId: { not: null }, updatedAt: { lt: new Date(Date.now() - 180000) } },
        take: 10,
        orderBy: { updatedAt: "asc" },
      })
    : [];
  let processed = 0,
    failed = 0;
  for (const run of runs) {
    try {
      if (
        !/^[\w-]{1,120}$/.test(run.agentId!) ||
        !run.remoteRunId ||
        !/^[\w-]{1,120}$/.test(run.remoteRunId)
      )
        throw new Error("Invalid stored agent ID.");
      if (run.status !== "FINISHED") await stopCursorRun(run.agentId!, run.remoteRunId);
      await deleteCursorAgent(run.agentId!);
      await db.codingAssistantRun.updateMany({
        where: { id: run.id, agentId: run.agentId },
        data: {
          agentId: null,
          remoteRunId: null,
          ...(run.status !== "FINISHED" ? { status: "CANCELLED" } : {}),
        },
      });
      processed++;
    } catch {
      failed++;
      logger.event("cursor-cleanup-required", "warn", { code: "REMOTE_CLEANUP_FAILED" });
    }
  }
  // A bounded history is retained for 90 days; never remove unresolved remote IDs.
  await db.codingAssistantRun.deleteMany({
    where: { agentId: null, createdAt: { lt: new Date(Date.now() - 90 * 86400000) } },
  });
  await db.studySource.updateMany({
    where: { status: "PROCESSING", createdAt: { lt: new Date(Date.now() - 180000) } },
    data: {
      status: "ERROR",
      error: "Processing was interrupted. Remove this source and upload again.",
    },
  });
  return { processed, failed };
}
