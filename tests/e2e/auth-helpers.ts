import { readFile } from "node:fs/promises";
import { expect, type APIRequestContext } from "@playwright/test";
export async function latestMail(email: string, subject: string) {
  const file =
    process.env.APP_ENV === "staging" ? ".local/mailbox-staging.ndjson" : ".local/mailbox.ndjson";
  const messages = (await readFile(file, "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as { to: string; subject: string; text: string });
  const message = messages
    .filter((item) => item.to === email && item.subject.includes(subject))
    .at(-1);
  expect(Boolean(message), "Expected a private test-mailbox message").toBe(true);
  return message!.text.match(/https?:\/\/\S+/)![0];
}
export async function verifyAndSignIn(
  request: APIRequestContext,
  email: string,
  password: string,
  origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
) {
  const verified = await request.get(await latestMail(email, "Verify"), { maxRedirects: 0 });
  expect(verified.status()).toBe(302);
  expect(new URL(verified.headers().location, origin).searchParams.has("error")).toBe(false);
  const login = await request.post(`${origin}/api/auth/sign-in/email`, {
    headers: { Origin: origin },
    data: { email, password },
  });
  expect(login.ok()).toBe(true);
}
