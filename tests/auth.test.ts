import "dotenv/config";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { afterAll, expect, it } from "vitest";
import { auth } from "../server/auth";
import { db } from "../server/db";
import { verificationId, rememberVerification } from "../server/auth-security";
import { createEmailVerificationToken } from "better-auth/api";
import { betterAuth } from "better-auth";

const origin = process.env.NEXT_PUBLIC_APP_URL!;
const users: string[] = [];
const password = "Auth-Integration-2026!";
let sequence = 0;
async function request(path: string, body?: object, cookie = "") {
  return auth.handler(
    new Request(new URL(`/api/auth${path}`, origin), {
      method: body ? "POST" : "GET",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        Cookie: cookie,
        "x-forwarded-for": `198.51.100.${(++sequence % 250) + 1}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }),
  );
}
async function mail(email: string, kind: string) {
  const rows = (await readFile(".local/mailbox.ndjson", "utf8"))
    .trim()
    .split("\n")
    .map((row) => JSON.parse(row));
  const message = rows.filter((row) => row.to === email && row.subject.includes(kind)).at(-1);
  expect(Boolean(message)).toBe(true);
  return new URL(message.text.match(/https?:\/\/\S+/)[0]);
}
const cookies = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((item) => item.split(";")[0])
    .join("; ");
async function signup() {
  const email = `auth-${randomUUID()}@example.test`;
  users.push(email);
  const result = await request("/sign-up/email", {
    name: "Auth learner",
    email,
    password,
    role: "ADMIN",
    callbackURL: "https://untrusted.example",
  });
  expect(result.status).toBe(200);
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  expect(user.role).toBe("STUDENT");
  expect(user.emailVerified).toBe(false);
  return { email, user };
}
async function verify(email: string) {
  const link = await mail(email, "Verify");
  const result = await auth.handler(new Request(link));
  expect(result.status).toBe(302);
  expect(new URL(result.headers.get("location")!, origin).searchParams.has("error")).toBe(false);
  return link;
}
afterAll(async () => {
  const records = await db.user.findMany({ where: { email: { in: users } }, select: { id: true } });
  await db.verification.deleteMany({ where: { value: { in: records.map((user) => user.id) } } });
  await db.user.deleteMany({ where: { email: { in: users } } });
  await db.$disconnect();
});

it("requires verification, binds roles and redirects, consumes links once, and supports resend", async () => {
  const { email, user } = await signup();
  expect((await request("/sign-in/email", { email, password })).status).toBe(403);
  expect(
    (await request("/send-verification-email", { email, callbackURL: "https://untrusted.example" }))
      .status,
  ).toBe(200);
  const link = await mail(email, "Verify");
  expect(new URL(link.searchParams.get("callbackURL")!, origin).origin).toBe(origin);
  const token = link.searchParams.get("token")!;
  const stored = await db.verification.findUniqueOrThrow({ where: { id: verificationId(token) } });
  expect(JSON.stringify(stored).includes(token)).toBe(false);
  await verify(email);
  expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).emailVerified).toBe(true);
  // A delivery retry of the same JWT must not resurrect a consumed link.
  await rememberVerification(user.id, token);
  const replay = await auth.handler(new Request(link));
  expect(new URL(replay.headers.get("location")!, origin).searchParams.has("error")).toBe(true);
  expect((await request("/sign-in/email", { email, password })).status).toBe(200);
  const unknown = await request("/send-verification-email", {
    email: `missing-${randomUUID()}@example.test`,
  });
  const existing = await request("/send-verification-email", { email });
  expect(await existing.json()).toEqual(await unknown.json());
});

it("rejects expired and tampered verification tokens and limits resends per address", async () => {
  const { email, user } = await signup();
  const link = await mail(email, "Verify");
  await db.verification.update({
    where: { id: verificationId(link.searchParams.get("token")!) },
    data: { expiresAt: new Date(0) },
  });
  expect((await auth.handler(new Request(link))).headers.get("location")).toContain("error=");
  // Independently exercise provider JWT expiry, even when the replay ledger is valid.
  const expired = await createEmailVerificationToken(
    process.env.AUTH_SECRET!,
    email,
    undefined,
    -1,
  );
  await rememberVerification(user.id, expired);
  expect((await request(`/verify-email?token=${expired}`)).headers.get("location")).toContain(
    "error=",
  );
  expect((await request("/verify-email?token=invalid")).headers.get("location")).toContain(
    "error=",
  );
  expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).emailVerified).toBe(false);
  for (let i = 0; i < 4; i++)
    expect((await request("/send-verification-email", { email })).status).toBe(200);
  expect((await request("/send-verification-email", { email })).status).toBe(429);
});

it("recovers with a hashed single-use reset token, enforces password policy and revokes all sessions", async () => {
  const { email, user } = await signup();
  await verify(email);
  const login = await request("/sign-in/email", { email, password });
  const cookie = cookies(login);
  const secondCookie = cookies(await request("/sign-in/email", { email, password }));
  const resetRequest = await request("/request-password-reset", {
    email,
    redirectTo: "https://untrusted.example",
  });
  expect(resetRequest.status).toBe(200);
  const unknown = await request("/request-password-reset", {
    email: `missing-${randomUUID()}@example.test`,
  });
  expect(await resetRequest.json()).toEqual(await unknown.json());
  const link = await mail(email, "Reset");
  const token = link.pathname.split("/").at(-1)!;
  const resetRecord = await db.verification.findFirstOrThrow({
    where: { value: user.id, identifier: { not: "consumed-email-verification" } },
  });
  expect(resetRecord.identifier.includes(token)).toBe(false);
  const redirect = await auth.handler(new Request(link));
  expect(new URL(redirect.headers.get("location")!, origin).pathname).toBe("/reset-password");
  expect((await request("/reset-password", { token, newPassword: "short" })).status).toBe(400);
  expect((await request("/reset-password", { token, newPassword: "x".repeat(129) })).status).toBe(
    400,
  );
  const newPassword = "Changed-Password-2026!";
  expect((await request("/reset-password", { token, newPassword })).status).toBe(200);
  expect((await request("/reset-password", { token, newPassword })).status).toBe(400);
  expect((await request("/sign-in/email", { email, password })).status).toBe(401);
  expect((await request("/sign-in/email", { email, password: newPassword })).status).toBe(200);
  for (const oldCookie of [cookie, secondCookie])
    expect(await (await request("/get-session", undefined, oldCookie)).json()).toBeNull();
});

it("rejects invalid/expired recovery tokens, expires and refreshes sessions, and revokes logout", async () => {
  const { email, user } = await signup();
  await verify(email);
  await request("/request-password-reset", { email });
  const link = await mail(email, "Reset");
  const token = link.pathname.split("/").at(-1)!;
  await db.verification.updateMany({ where: { value: user.id }, data: { expiresAt: new Date(0) } });
  for (const candidate of [token, "not-a-real-token"])
    expect(
      (await request("/reset-password", { token: candidate, newPassword: password })).status,
    ).toBe(400);
  const login = await request("/sign-in/email", { email, password });
  const cookie = cookies(login);
  const setCookie = login.headers.getSetCookie().join(";");
  expect(setCookie.toLowerCase()).toContain("httponly");
  expect(setCookie.toLowerCase()).toContain("samesite=lax");
  expect(setCookie.toLowerCase()).toContain("path=/");
  expect(setCookie.toLowerCase()).toContain("max-age=");
  const stale = new Date(Date.now() + 3600000);
  await db.session.updateMany({
    where: { userId: user.id },
    data: { expiresAt: stale, updatedAt: new Date(Date.now() - 2 * 86400000) },
  });
  expect((await (await request("/get-session", undefined, cookie)).json()).user.id).toBe(user.id);
  expect(
    (await db.session.findFirstOrThrow({ where: { userId: user.id } })).expiresAt.getTime(),
  ).toBeGreaterThan(stale.getTime());
  await request("/sign-out", {}, cookie);
  expect(await (await request("/get-session", undefined, cookie)).json()).toBeNull();
  const lastCookie = cookies(await request("/sign-in/email", { email, password }));
  await db.session.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(0) } });
  expect(await (await request("/get-session", undefined, lastCookie)).json()).toBeNull();
  expect(
    await (await request("/get-session", undefined, "better-auth.session_token=invalid")).json(),
  ).toBeNull();
});
it("rate limits sign-in by address even when forwarding headers change", async () => {
  const email = `login-limit-${randomUUID()}@example.test`;
  for (let i = 0; i < 10; i++)
    expect((await request("/sign-in/email", { email, password })).status).toBe(401);
  expect((await request("/sign-in/email", { email, password })).status).toBe(429);
});
it("sets Secure, HttpOnly and host-only cookies for HTTPS configuration", async () => {
  const { email } = await signup();
  await verify(email);
  const secureOrigin = "https://staging.codeverse.test";
  const secureAuth = betterAuth({
    ...auth.options,
    baseURL: secureOrigin,
    trustedOrigins: [secureOrigin],
  });
  const response = await secureAuth.handler(
    new Request(`${secureOrigin}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { Origin: secureOrigin, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }),
  );
  expect(response.status).toBe(200);
  const cookie = response.headers.getSetCookie().join(";").toLowerCase();
  expect(cookie).toMatch(/;\s*secure(?:;|$)/);
  expect(cookie).toContain("httponly");
  expect(cookie).toContain("samesite=lax");
  expect(cookie).not.toContain("domain=");
});
