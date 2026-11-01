import type { Instrumentation } from "next";
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { observeProcessErrors } = await import("./server/process-monitor");
    observeProcessErrors();
  }
}
export const onRequestError: Instrumentation.onRequestError = async () => {
  const { logger } = await import("./server/errors");
  logger.event("unhandled-request-error", "error", {
    requestId: crypto.randomUUID(),
    code: "REQUEST_FATAL",
  });
};
