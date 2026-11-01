import { requireUser } from "@/server/session";
import { gateAnalytics } from "@/server/gate-analytics";
import { correlationId, apiFailure } from "@/server/observability";
export async function GET() {
  const requestId = correlationId();
  try {
    const user = await requireUser();
    return Response.json(await gateAnalytics(user.id), {
      headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
    });
  } catch (error) {
    return apiFailure(error, requestId, "analytics-failed");
  }
}
