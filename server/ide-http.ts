import { requireUser } from "./session";
import { assert, logger } from "./errors";
import { trustedOrigins } from "./origins";
import { consumeLimit } from "./rate-limit";
import { correlationId, apiFailure } from "./observability";
export const ideResponse = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export async function ideRequest(
  request: Request | null,
  handle: (user: Awaited<ReturnType<typeof requireUser>>, body: unknown) => Promise<Response>,
) {
  const requestId = correlationId();
  try {
    const user = await requireUser();
    assert(
      (await consumeLimit(`ide:${user.id}`, { window: 60, max: 60 })).allowed,
      "Too many playground requests. Try again in a minute.",
      429,
    );
    let body: unknown;
    if (request) {
      assert(
        trustedOrigins.includes(request.headers.get("origin") ?? ""),
        "Invalid request origin.",
        403,
      );
      // Bound the stream as well as content-length; chunked uploads cannot bypass the cap.
      const reader = request.body?.getReader();
      assert(reader, "Request body required.");
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          assert(size <= 300000, "Request too large.", 413);
          chunks.push(value);
        }
      } finally {
        await reader.cancel();
      }
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    }
    const response = await handle(user, body);
    response.headers.set("X-Request-ID", requestId);
    return response;
  } catch (error) {
    logger.event("playground-request-failed", "warn", { requestId });
    return apiFailure(error, requestId, "playground");
  }
}
