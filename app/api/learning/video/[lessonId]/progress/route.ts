import { apiFailure, correlationId } from "@/server/observability";
import { assert } from "@/server/errors";
import { consumeLimit } from "@/server/rate-limit";
import { trustedOrigins } from "@/server/origins";
import { requireUser } from "@/server/session";
import { saveVideoProgress } from "@/server/video-learning";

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
      (await consumeLimit(`video-progress:${user.id}`, { window: 60, max: 90 })).allowed,
      "Too many progress updates. Try again in a minute.",
      429,
    );
    const { lessonId } = await params;
    const body = await request.json();
    const progress = await saveVideoProgress(user.id, lessonId, body);
    return Response.json(
      { data: progress },
      { headers: { "Cache-Control": "no-store", "X-Request-ID": requestId } },
    );
  } catch (error) {
    return apiFailure(error, requestId, "video-progress-failed");
  }
}
