import { createHash } from "node:crypto";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { db } from "./db";
import { consumeLimit } from "./rate-limit";
import { authBaseURL } from "./origins";

export const VERIFICATION_SECONDS = 30 * 60;
export const RESET_SECONDS = 15 * 60;
export const verificationId = (token: string) =>
  `email-verification:${createHash("sha256").update(token).digest("hex")}`;

export async function rememberVerification(userId: string, token: string) {
  const id = verificationId(token);
  const expiresAt = new Date(Date.now() + VERIFICATION_SECONDS * 1000);
  await db.verification.upsert({
    where: { id },
    create: { id, identifier: id, value: userId, expiresAt },
    update: {},
  });
}

export const authSecurity = createAuthMiddleware(async (ctx) => {
  const path = ctx.path;
  if (path === "/sign-up/email") {
    const name = typeof ctx.body?.name === "string" ? ctx.body.name.trim() : "";
    if (name.length < 2 || name.length > 70)
      throw new APIError("BAD_REQUEST", { message: "Use a name between 2 and 70 characters." });
    ctx.body.name = name;
  }
  if (path === "/sign-in/email") {
    const email = typeof ctx.body?.email === "string" ? ctx.body.email.trim().toLowerCase() : "";
    const limit = await consumeLimit(`auth-login:${email}`, { window: 60, max: 10 });
    if (!limit.allowed)
      throw new APIError("TOO_MANY_REQUESTS", {
        message: "Please wait a minute before trying to sign in again.",
      });
  }
  if (["/sign-up/email", "/send-verification-email", "/request-password-reset"].includes(path)) {
    const email = typeof ctx.body?.email === "string" ? ctx.body.email.trim().toLowerCase() : "";
    const limit = await consumeLimit(`auth-email:${path}:${email}`, { window: 900, max: 4 });
    if (!limit.allowed)
      throw new APIError("TOO_MANY_REQUESTS", {
        message: "Please wait before requesting another email.",
      });
    // Redirect destinations are chosen by the backend, including for direct API clients.
    if (path === "/request-password-reset") ctx.body.redirectTo = `${authBaseURL}/reset-password`;
    else ctx.body.callbackURL = `${authBaseURL}/verify-email?verified=1`;
  }
  if (path === "/verify-email") {
    ctx.query ??= {};
    ctx.query.callbackURL = `${authBaseURL}/verify-email?verified=1`;
    const token = typeof ctx.query?.token === "string" ? ctx.query.token : "";
    // Better Auth validates the JWT; this persistent atomic claim adds single use.
    const claimed = await db.verification.updateMany({
      where: {
        id: verificationId(token),
        identifier: verificationId(token),
        expiresAt: { gt: new Date() },
      },
      data: { identifier: "consumed-email-verification" },
    });
    if (claimed.count !== 1)
      throw ctx.redirect(`${authBaseURL}/verify-email?error=INVALID_OR_EXPIRED_TOKEN`);
  }
  if (path.startsWith("/reset-password/")) {
    ctx.query ??= {};
    ctx.query.callbackURL = `${authBaseURL}/reset-password`;
  }
});
