import { apiFailure, correlationId } from "@/server/observability";
import { assert } from "@/server/errors";
import { consumeLimit } from "@/server/rate-limit";
import { requireUser } from "@/server/session";
import { lessonVideoState } from "@/server/video-learning";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ lessonId: string }> },
) {
  const requestId = correlationId();
  try {
    const user = await requireUser();
    assert(
      (await consumeLimit(`video-state:${user.id}`, { window: 60, max: 120 })).allowed,
      "Too many video requests. Try again in a minute.",
      429,
    );
    const { lessonId } = await params;
    const state = await lessonVideoState(user.id, lessonId);
    return Response.json(
      { data: state },
      { headers: { "Cache-Control": "no-store", "X-Request-ID": requestId } },
    );
  } catch (error) {
    return apiFailure(error, requestId, "video-state-failed");
  }
}
