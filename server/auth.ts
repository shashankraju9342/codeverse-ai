import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import { sendEmail } from "@/services/email";
import { consumeLimit } from "./rate-limit";
import { authBaseURL, trustedOrigins } from "./origins";
import {
  authSecurity,
  rememberVerification,
  VERIFICATION_SECONDS,
  RESET_SECONDS,
} from "./auth-security";
async function deliverAuthEmail(to: string, subject: string, text: string) {
  try {
    await sendEmail(to, subject, text);
  } catch {
    console.error(JSON.stringify({ event: "auth-email-delivery-failed", level: "error" }));
  }
}
if (
  process.env.NODE_ENV === "production" &&
  (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32)
) {
  throw new Error("Production requires AUTH_SECRET with at least 32 characters.");
}
export const auth = betterAuth({
  secret: process.env.AUTH_SECRET,
  baseURL: authBaseURL,
  database: prismaAdapter(db, { provider: "postgresql" }),
  trustedOrigins,
  hooks: { before: authSecurity },
  verification: { storeIdentifier: "hashed" },
  logger: {
    level: "warn",
    log: (level) => console.error(JSON.stringify({ event: "authentication", level })),
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    requireEmailVerification: true,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: RESET_SECONDS,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) =>
      deliverAuthEmail(user.email, "Reset your Codeverse password", `Reset your password: ${url}`),
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: false,
    expiresIn: VERIFICATION_SECONDS,
    sendVerificationEmail: async ({ user, url, token }) => {
      await rememberVerification(user.id, token);
      await deliverAuthEmail(
        user.email,
        "Verify your Codeverse account",
        `Verify your email: ${url}`,
      );
    },
    afterEmailVerification: async (user) => {
      await db.verification.updateMany({
        where: { value: user.id, identifier: { startsWith: "email-verification:" } },
        data: { identifier: "consumed-email-verification" },
      });
    },
  },
  socialProviders:
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {},
  user: { additionalFields: { role: { type: "string", defaultValue: "STUDENT", input: false } } },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: false },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 30,
    customStorage: { consume: (key, rule) => consumeLimit(`auth:${key}`, rule) },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await db.profile.create({ data: { userId: user.id } });
        },
      },
    },
  },
  plugins: [nextCookies()],
});
