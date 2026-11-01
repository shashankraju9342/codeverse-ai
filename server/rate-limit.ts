import { createHash } from "node:crypto";
import { db } from "./db";

/** One atomic write shared by all application instances. No in-memory bypass. */
export async function consumeLimit(identity: string, rule: { window: number; max: number }) {
  const key = createHash("sha256").update(identity).digest("hex");
  const now = new Date();
  const expires = new Date(now.getTime() + rule.window * 1000);
  const [row] = await db.$queryRaw<{ count: number; expiresAt: Date }[]>`
    INSERT INTO "RateLimit" ("key", "count", "expiresAt")
    VALUES (${key}, 1, ${expires})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN 1 ELSE LEAST("RateLimit"."count" + 1, ${rule.max + 1}) END,
      "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN ${expires} ELSE "RateLimit"."expiresAt" END
    RETURNING "count", "expiresAt"
  `;
  return {
    allowed: row.count <= rule.max,
    retryAfter:
      row.count <= rule.max
        ? null
        : Math.max(1, Math.ceil((row.expiresAt.getTime() - now.getTime()) / 1000)),
  };
}
