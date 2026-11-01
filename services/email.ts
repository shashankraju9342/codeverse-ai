export function emailTransport() {
  return process.env.EMAIL_TRANSPORT ?? (process.env.RESEND_API_KEY ? "resend" : "local");
}

export async function sendEmail(to: string, subject: string, text: string) {
  const transport = emailTransport();
  if (transport === "local") {
    const localStaging =
      process.env.EMAIL_TRANSPORT === "local" &&
      process.env.APP_ENV === "staging" &&
      process.env.LOCAL_STAGING === "1" &&
      ["localhost", "127.0.0.1"].includes(new URL(process.env.NEXT_PUBLIC_APP_URL!).hostname);
    if (
      process.env.APP_ENV === "production" ||
      (process.env.NODE_ENV === "production" && !localStaging)
    )
      throw new Error("A live email provider is required in hosted environments");
    const { mkdir, appendFile } = await import("node:fs/promises");
    await mkdir(".local", { recursive: true });
    await appendFile(
      process.env.APP_ENV === "staging" ? ".local/mailbox-staging.ndjson" : ".local/mailbox.ndjson",
      JSON.stringify({ to, subject, text, at: new Date().toISOString() }) + "\n",
      { mode: 0o600 },
    );
    return;
  }
  if (transport !== "resend" || !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)
    throw new Error("Email provider and sender must be configured");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text }),
  });
  if (!response.ok) throw new Error("Email provider rejected the request");
  const receipt = await response.json();
  if (typeof receipt.id !== "string") throw new Error("Email provider returned an invalid receipt");
}
