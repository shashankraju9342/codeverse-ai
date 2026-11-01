import { db } from "@/server/db";
import { correlationId } from "@/server/observability";
import { logger } from "@/server/errors";
export async function GET() {
  const requestId = correlationId();
  const headers = { "Cache-Control": "no-store", "X-Request-ID": requestId };
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok" }, { headers });
  } catch {
    logger.event("database-unavailable", "error", {
      requestId,
      status: 503,
      code: "DATABASE_UNAVAILABLE",
    });
    return Response.json({ status: "unavailable", requestId }, { status: 503, headers });
  }
}
