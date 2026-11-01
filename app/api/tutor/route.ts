import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/server/session";
import { assert, AppError } from "@/server/errors";
import { consumeLimit } from "@/server/rate-limit";
import { trustedOrigins } from "@/server/origins";
import { correlationId, apiFailure } from "@/server/observability";
import { handleUserAction } from "@/server/actions/user-actions";

export async function POST(request: Request) {
  const requestId = correlationId();
  try {
    const origin = request.headers.get("origin");
    assert(origin !== null && trustedOrigins.includes(origin), "Invalid request origin.", 403);
    const user = await requireUser();

    const limit = await consumeLimit(`action:${user.id}:tutor`, { window: 60, max: 12 });
    assert(limit.allowed, "Please wait a minute before requesting another tutor reply.", 429);

    const body = await request.json();
    const result = await handleUserAction(user, "tutor", body);
    assert(result, "Tutor response failed.");

    return NextResponse.json(
      { data: result },
      { headers: { "X-Request-ID": requestId, "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof AppError) {
      return apiFailure(error, requestId, "tutor-failed");
    }
    return apiFailure(error, requestId, "tutor-failed");
  }
}

