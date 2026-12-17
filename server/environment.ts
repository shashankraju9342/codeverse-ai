export function validateEnvironment(env: Record<string, string | undefined>) {
  if (env.NODE_ENV === "production" && !env.APP_ENV)
    throw new Error("Production-mode processes require an explicit APP_ENV.");
  const environment = env.APP_ENV ?? "development";
  if (!["development", "staging", "production"].includes(environment))
    throw new Error("Invalid APP_ENV.");
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  let database: URL;
  try {
    database = new URL(env.DATABASE_URL);
  } catch {
    throw new Error("Invalid DATABASE_URL.");
  }
  if (!["postgres:", "postgresql:"].includes(database.protocol))
    throw new Error("PostgreSQL is required.");
  if (environment !== "development") {
    if (database.pathname !== `/codeverse_${environment}`)
      throw new Error(`${environment} requires its dedicated codeverse_${environment} database.`);
    if (!env.AUTH_SECRET || env.AUTH_SECRET.length < 32)
      throw new Error("A separate AUTH_SECRET of at least 32 characters is required.");
    let origin: URL;
    try {
      origin = new URL(env.NEXT_PUBLIC_APP_URL ?? "");
    } catch {
      throw new Error("A valid NEXT_PUBLIC_APP_URL is required.");
    }
    const localStaging =
      environment === "staging" &&
      env.LOCAL_STAGING === "1" &&
      ["localhost", "127.0.0.1"].includes(origin.hostname);
    if (!localStaging && origin.protocol !== "https:")
      throw new Error("Hosted staging/production requires HTTPS.");
    if (env.EMAIL_TRANSPORT === "local" && !localStaging)
      throw new Error("Local email transport is forbidden in hosted environments.");
    if (!localStaging) {
      if (env.EMAIL_TRANSPORT !== "resend" || !env.RESEND_API_KEY?.trim())
        throw new Error("Hosted environments require Resend transport and an API key.");
      const sender = env.EMAIL_FROM?.match(/(?:<|^)([^<>\s]+@[^<>\s]+)>?$/)?.[1];
      if (!sender || /@(resend\.dev|[^@]*\.example|example\.(com|org|net))$/i.test(sender))
        throw new Error("Hosted environments require an owned, verified sender domain.");
    }
    if (env.LOCAL_NETWORK_ORIGIN)
      throw new Error("LAN development origins are not permitted in staging/production.");
    if (env.DEMO_PASSWORD)
      throw new Error("Demo account credentials are not permitted in staging/production.");
    if (
      !["localhost", "127.0.0.1", "::1"].includes(database.hostname) &&
      !["verify-full", "verify-ca"].includes(database.searchParams.get("sslmode") ?? "")
    )
      throw new Error("Remote PostgreSQL requires verified TLS.");
  }
  const mediaAllowlist = (env.VIDEO_HOST_ALLOWLIST ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  for (const value of mediaAllowlist) {
    let origin: URL;
    try {
      origin = new URL(value);
    } catch {
      throw new Error("VIDEO_HOST_ALLOWLIST entries must be absolute media origins.");
    }
    if (!["https:", "http:"].includes(origin.protocol) || origin.pathname !== "/")
      throw new Error("VIDEO_HOST_ALLOWLIST entries must be exact media origins without paths.");
    if (origin.username || origin.password)
      throw new Error("VIDEO_HOST_ALLOWLIST entries must not contain credentials.");
    if (environment !== "development" && origin.protocol !== "https:")
      throw new Error("Hosted environments require HTTPS video media origins.");
  }
  if (env.VIDEO_DEFAULT_COMPLETION_PERCENT) {
    const threshold = Number(env.VIDEO_DEFAULT_COMPLETION_PERCENT);
    if (!Number.isInteger(threshold) || threshold < 1 || threshold > 100)
      throw new Error("VIDEO_DEFAULT_COMPLETION_PERCENT must be a whole number from 1 to 100.");
  }
  const cloudflare = [
    env.CLOUDFLARE_STREAM_CUSTOMER_CODE,
    env.CLOUDFLARE_STREAM_SIGNING_KEY_ID,
    env.CLOUDFLARE_STREAM_SIGNING_PRIVATE_KEY,
  ].map((value) => value?.trim() ?? "");
  if (cloudflare.some(Boolean) && !cloudflare.every(Boolean))
    throw new Error(
      "Cloudflare Stream requires the customer code, signing key ID and signing private key together.",
    );
  if (cloudflare[0] && !/^[a-z0-9-]+$/i.test(cloudflare[0]))
    throw new Error("CLOUDFLARE_STREAM_CUSTOMER_CODE is invalid.");
  if (cloudflare[2] && !cloudflare[2].includes("PRIVATE KEY"))
    throw new Error("CLOUDFLARE_STREAM_SIGNING_PRIVATE_KEY must be a PEM RSA private key.");
  if (env.MIGRATION_DATABASE_URL) {
    let migration: URL;
    try {
      migration = new URL(env.MIGRATION_DATABASE_URL);
    } catch {
      throw new Error("Invalid MIGRATION_DATABASE_URL.");
    }
    if (migration.host !== database.host || migration.pathname !== database.pathname)
      throw new Error("Migration and application database targets must match.");
    if (!["postgres:", "postgresql:"].includes(migration.protocol))
      throw new Error("Migration connection must use PostgreSQL.");
    if (
      environment !== "development" &&
      !["localhost", "127.0.0.1", "::1"].includes(migration.hostname) &&
      !["verify-full", "verify-ca"].includes(migration.searchParams.get("sslmode") ?? "")
    )
      throw new Error("Remote migration connections require verified TLS.");
  }
  return { environment, databaseURL: env.DATABASE_URL };
}
