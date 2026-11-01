import { requireUser } from "./session";
import { assert } from "./errors";
import { trustedOrigins } from "./origins";
import { consumeLimit } from "./rate-limit";
import { apiFailure, correlationId } from "./observability";
export const privateJSON = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
export async function boundedBody(request: Request, max = 300000) {
  const reader = request.body?.getReader();
  assert(reader, "Request body required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      assert(size <= max, "Request too large.", 413);
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  return Buffer.concat(chunks);
}
export async function aiRequest(request: Request, handle: (userId: string) => Promise<Response>) {
  const id = correlationId();
  try {
    const user = await requireUser();
    if (request.method !== "GET")
      assert(
        trustedOrigins.includes(request.headers.get("origin") ?? ""),
        "Invalid request origin.",
        403,
      );
    assert(
      (await consumeLimit(`ai-http:${user.id}`, { window: 60, max: 90 })).allowed,
      "Too many requests. Try again in a minute.",
      429,
    );
    const result = await handle(user.id);
    result.headers.set("X-Request-ID", id);
    return result;
  } catch (error) {
    return apiFailure(error, id, "ai-workspace-failed");
  }
}
export async function aiBudget(userId: string, module: string) {
  assert(
    (await consumeLimit(`ai-generation:${module}:${userId}`, { window: 86400, max: 30 })).allowed,
    "Daily AI request limit reached (30).",
    429,
  );
}
