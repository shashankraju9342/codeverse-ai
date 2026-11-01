import { auth } from "@/server/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { correlationId, apiFailure } from "@/server/observability";
import { logger } from "@/server/errors";
const handlers = toNextJsHandler(auth);
async function handle(request: Request, method: "GET" | "POST") {
  const requestId = correlationId();
  try {
    const response = await handlers[method](request);
    response.headers.set("X-Request-ID", requestId);
    if (response.status >= 400)
      logger.event("authentication-rejected", response.status >= 500 ? "error" : "warn", {
        requestId,
        status: response.status,
      });
    return response;
  } catch (error) {
    return apiFailure(error, requestId, "authentication-failed");
  }
}
export const GET = (request: Request) => handle(request, "GET");
export const POST = (request: Request) => handle(request, "POST");
