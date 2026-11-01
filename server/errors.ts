export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function assert(condition: unknown, message: string, status = 400): asserts condition {
  if (!condition) throw new AppError(status, message);
}
export const logger = {
  event(
    event: string,
    level: "error" | "warn" | "info",
    context: { requestId?: string; status?: number; code?: string } = {},
  ) {
    // Allowlisted scalar metadata only: no request bodies, URLs, identities or error messages.
    const entry = {
      level,
      event: event.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80),
      time: new Date().toISOString(),
      ...context,
    };
    if (level === "error") console.error(JSON.stringify(entry));
    else if (level === "warn") console.warn(JSON.stringify(entry));
    else console.info(JSON.stringify(entry));
  },
  error(event: string, error: unknown, context: { requestId?: string } = {}) {
    console.error(
      JSON.stringify({
        level: "error",
        event,
        type:
          error instanceof Error &&
          [
            "Error",
            "TypeError",
            "RangeError",
            "AppError",
            "PrismaClientKnownRequestError",
            "PrismaClientInitializationError",
          ].includes(error.name)
            ? error.name
            : "Unknown",
        time: new Date().toISOString(),
        ...context,
      }),
    );
  },
};
