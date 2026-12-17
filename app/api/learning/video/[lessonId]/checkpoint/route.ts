import { apiFailure, correlationId } from "@/server/observability";
import { assert } from "@/server/errors";
import { consumeLimit } from "@/server/rate-limit";
import { trustedOrigins } from "@/server/origins";
import { requireUser } from "@/server/session";
import { recordCheckpointAttempt } from "@/server/video-learning";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ lessonId: string }> },
) {
  const requestId = correlationId();
  try {
    assert(
      trustedOrigins.includes(request.headers.get("origin") ?? ""),
      "Invalid request origin.",
      403,
    );
    const user = await requireUser();
    assert(
      (await consumeLimit(`video-checkpoint:${user.id}`, { window: 60, max: 40 })).allowed,
      "Too many checkpoint submissions. Try again in a minute.",
      429,
    );
    const { lessonId } = await params;
    const body = await request.json();
    const result = await recordCheckpointAttempt(user.id, lessonId, body);
    return Response.json(
      { data: result },
      { headers: { "Cache-Control": "no-store", "X-Request-ID": requestId } },
    );
  } catch (error) {
    return apiFailure(error, requestId, "video-checkpoint-failed");
  }
}
