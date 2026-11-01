import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { requireUser } from "@/server/session";
import { AppError, assert, logger } from "@/server/errors";
import { consumeLimit } from "@/server/rate-limit";
import { trustedOrigins } from "@/server/origins";
import { correlationId } from "@/server/observability";

import { handleLearningAction } from "@/server/actions/learning-actions";
import { handleGateAction } from "@/server/actions/gate-actions";
import { handleUserAction } from "@/server/actions/user-actions";
import { handleAdminAction } from "@/server/actions/admin-actions";

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const requestId = correlationId();
  const response = await handlePost(request, { params }, requestId);
  response.headers.set("X-Request-ID", requestId);
  response.headers.set("Cache-Control", "no-store");
  if (response.status >= 400 && response.status < 500)
    logger.event("action-rejected", "warn", { requestId, status: response.status });
  return response;
}

async function handlePost(
  request: Request,
  { params }: { params: Promise<{ action: string }> },
  requestId: string,
) {
  try {
    const origin = request.headers.get("origin");
    assert(origin !== null && trustedOrigins.includes(origin), "Invalid request origin.", 403);
    assert(
      Number(request.headers.get("content-length") ?? 0) < 1000000,
      "Request is too large.",
      413,
    );
    const user = await requireUser();
    const { action } = await params;
    const limit = await consumeLimit(`action:${user.id}:${action}`, {
      window: 60,
      max: action === "tutor" ? 12 : 120,
    });
    assert(limit.allowed, "Please wait a minute before trying again.", 429);
    const raw = await request.text();
    assert(raw.length < 1000000, "Request too large", 413);
    const body = JSON.parse(raw);

    let result: unknown = null;

    if (action.startsWith("admin-")) {
      result = await handleAdminAction(user, action, body);
    } else {
      result =
        (await handleLearningAction(user.id, action, body)) ??
        (await handleGateAction(user.id, action, body)) ??
        (await handleUserAction(user, action, body));
    }

    if (result === null || result === undefined) {
      throw new AppError(404, "Action not found.");
    }

    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof z.ZodError)
      return NextResponse.json(
        { error: error.issues.map((i) => i.message).join(" ") },
        { status: 400 },
      );
    if (error instanceof AppError)
      return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof SyntaxError)
      return NextResponse.json({ error: "Invalid request format." }, { status: 400 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      return NextResponse.json(
        { error: "This record already exists. Refresh and try again." },
        { status: 409 },
      );
    logger.error("action_failed", error, { requestId });
    return NextResponse.json(
      { error: "We could not save this change. Please try again." },
      { status: 500 },
    );
  }
}
