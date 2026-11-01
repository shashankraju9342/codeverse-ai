import { randomUUID } from "node:crypto";
import { AppError, logger } from "./errors";
import { ZodError } from "zod";
export const correlationId = () => randomUUID();
export function apiFailure(error: unknown, requestId: string, event = "api-failed") {
  const status =
    error instanceof AppError
      ? error.status
      : error instanceof ZodError || error instanceof SyntaxError
        ? 400
        : 500;
  logger.event(event, status >= 500 ? "error" : "warn", {
    requestId,
    status,
    code: status >= 500 ? "INTERNAL_ERROR" : "REQUEST_REJECTED",
  });
  return Response.json(
    {
      error:
        status >= 500
          ? "The request could not be completed."
          : error instanceof AppError
            ? error.message
            : "Invalid request.",
      requestId,
    },
    { status, headers: { "Cache-Control": "no-store", "X-Request-ID": requestId } },
  );
}
