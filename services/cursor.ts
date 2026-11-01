import { AppError } from "@/server/errors";

const root = "https://api.cursor.com/v1";
export function cursorStatus() {
  const configured = Boolean(
    process.env.CURSOR_API_KEY && process.env.CURSOR_CLOUD_ENABLED === "true",
  );
  return {
    provider: "Cursor Cloud Agents",
    configured,
    state: configured ? "Configured · connection checked when you send" : "Not Connected",
    detail:
      "Requires a Cursor API key and no-repository Cloud Agents access. Only the submitted workspace is sent.",
  };
}
export async function cursorRequest(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
  allowedStatuses: number[] = [],
) {
  if (!cursorStatus().configured) throw new AppError(503, "Cursor is Not Connected.");
  const response = await fetch(root + path, {
    method,
    cache: "no-store",
    redirect: "error",
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(path.endsWith("/stream") ? 120000 : 30000)])
      : AbortSignal.timeout(30000),
    headers: {
      Authorization: `Bearer ${process.env.CURSOR_API_KEY}`,
      "Content-Type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok && !allowedStatuses.includes(response.status))
    throw new AppError(
      502,
      "Cursor could not complete the request. Check credentials, cloud access and account limits.",
    );
  return response;
}
export async function stopCursorRun(agentId: string, runId: string) {
  const path = `/agents/${agentId}/runs/${runId}`;
  const response = await cursorRequest(`${path}/cancel`, "POST", undefined, undefined, [404, 409]);
  if (response.status === 409) {
    const state = await cursorRequest(path, "GET", undefined, undefined, [404]);
    if (
      state.status !== 404 &&
      !["FINISHED", "ERROR", "CANCELLED", "EXPIRED"].includes((await state.json()).status)
    )
      throw new Error("Remote cancellation is not confirmed.");
  }
}
export async function deleteCursorAgent(agentId: string) {
  await cursorRequest(`/agents/${agentId}`, "DELETE", undefined, undefined, [404]);
}
export type CursorProgress = { type: "status" | "text"; text: string };
export async function readCursorStream(response: Response, emit: (value: CursorProgress) => void) {
  if (!response.body) throw new Error("Missing Cursor stream.");
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let pending = "",
    bytes = 0,
    finalText: string | undefined;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 2000000) throw new Error("Cursor stream exceeded the output limit.");
      pending += decoder.decode(value, { stream: true }).replace(/\r/g, "");
      let end: number;
      while ((end = pending.indexOf("\n\n")) >= 0) {
        const block = pending.slice(0, end);
        pending = pending.slice(end + 2);
        const event = block
          .split("\n")
          .find((l) => l.startsWith("event:"))
          ?.slice(6)
          .trim();
        const data = block
          .split("\n")
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5).trimStart())
          .join("\n");
        if (!data || !["status", "assistant", "result", "error"].includes(event ?? "")) continue;
        const item = JSON.parse(data);
        if (event === "error") throw new Error("Cursor stream failed.");
        if (event === "status" && typeof item.status === "string")
          emit({ type: "status", text: item.status.slice(0, 80) });
        if (event === "assistant" && typeof item.text === "string")
          emit({ type: "text", text: item.text.slice(0, 60000) });
        if (event === "result") {
          if (item.status !== "FINISHED" || typeof item.text !== "string")
            throw new Error("Cursor run did not finish.");
          finalText = item.text;
        }
      }
    }
  } finally {
    await reader.cancel();
  }
  if (!finalText || finalText.length > 180000) throw new Error("Cursor returned no valid result.");
  return finalText;
}
export function parseProviderJSON(text: string): unknown {
  return JSON.parse(
    text
      .trim()
      .replace(/^```(?:json)?\s*/, "")
      .replace(/\s*```$/, ""),
  );
}
