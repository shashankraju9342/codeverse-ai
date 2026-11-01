import { requireUser } from "@/server/session";
import { accountExport } from "@/server/account-data";
import { correlationId, apiFailure } from "@/server/observability";
import { consumeLimit } from "@/server/rate-limit";
import { assert, logger } from "@/server/errors";
export async function GET() {
  const requestId = correlationId();
  try {
    const user = await requireUser();
    assert(
      (await consumeLimit(`export:${user.id}`, { window: 3600, max: 5 })).allowed,
      "Please wait before exporting again.",
      429,
    );
    const iterator = accountExport(user.id);
    const first = await iterator.next();
    const encoder = new TextEncoder();
    let initial = true;
    const stream = new ReadableStream({
      async pull(controller) {
        try {
          const item = initial ? first : await iterator.next();
          initial = false;
          if (item.done) controller.close();
          else controller.enqueue(encoder.encode(item.value));
        } catch {
          logger.event("account-export-stream-failed", "error", {
            requestId,
            code: "EXPORT_FAILED",
          });
          controller.error(new Error("Export interrupted. Please retry."));
          await iterator.return(undefined);
        }
      },
      async cancel() {
        await iterator.return(undefined);
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": "attachment; filename=codeverse-account.json",
        "Cache-Control": "no-store",
        "X-Request-ID": requestId,
      },
    });
  } catch (error) {
    return apiFailure(error, requestId, "account-export-failed");
  }
}
