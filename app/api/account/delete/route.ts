import { requireUser } from "@/server/session";
import { deleteAccount } from "@/server/account-data";
import { trustedOrigins } from "@/server/origins";
import { assert } from "@/server/errors";
import { consumeLimit } from "@/server/rate-limit";
import { correlationId, apiFailure } from "@/server/observability";
import { z } from "zod";
export async function POST(request: Request) {
  const requestId = correlationId();
  try {
    assert(
      trustedOrigins.includes(request.headers.get("origin") ?? ""),
      "Invalid request origin.",
      403,
    );
    const user = await requireUser();
    assert(
      (await consumeLimit(`account-delete:${user.id}`, { window: 900, max: 5 })).allowed,
      "Please wait before trying again.",
      429,
    );
    const raw = await request.text();
    assert(raw.length < 4096, "Request too large.", 413);
    const body = z
      .object({
        password: z.string().min(10).max(128),
        confirmation: z.literal("DELETE MY ACCOUNT"),
      })
      .strict()
      .parse(JSON.parse(raw));
    const result = await deleteAccount(user.id, body.password, body.confirmation);
    return Response.json(result, {
      headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
    });
  } catch (error) {
    return apiFailure(error, requestId, "account-delete-failed");
  }
}
