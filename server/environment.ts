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
