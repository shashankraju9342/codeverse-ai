import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { parse } from "dotenv";
import pg from "pg";
import { validateEnvironment } from "../server/environment";

// Creates only dedicated Codeverse databases/roles; never resets an existing database.
await mkdir(".local/native", { recursive: true });
for (const environment of ["development", "staging"] as const) {
  const path = `.local/native/${environment}.secret`;
  try {
    await writeFile(path, randomBytes(36).toString("hex"), { flag: "wx", mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
}
const docker = spawnSync("docker", ["compose", "-f", "compose.native.yaml", "up", "-d", "--wait"], {
  stdio: "inherit",
});
if (docker.status !== 0) process.exit(docker.status ?? 1);
for (const [environment, port] of [
  ["development", 5440],
  ["staging", 5441],
] as const) {
  const file = `.env.${environment === "development" ? "native" : "staging"}`;
  let settings: Record<string, string>;
  try {
    settings = parse(await readFile(file));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    const appPassword = randomBytes(32).toString("hex");
    const ownerPassword = randomBytes(32).toString("hex");
    settings = {
      APP_ENV: environment,
      DATABASE_URL: `postgresql://codeverse_app:${appPassword}@127.0.0.1:${port}/codeverse_${environment}`,
      MIGRATION_DATABASE_URL: `postgresql://codeverse_migrator:${ownerPassword}@127.0.0.1:${port}/codeverse_${environment}`,
      AUTH_SECRET: randomBytes(36).toString("base64url"),
      NEXT_PUBLIC_APP_URL: `http://localhost:${environment === "development" ? 3000 : 3001}`,
      LOCAL_NETWORK_ORIGIN: "",
      LOCAL_STAGING: environment === "staging" ? "1" : "",
      DEMO_PASSWORD: environment === "development" ? randomBytes(18).toString("base64url") : "",
      RESEND_API_KEY: "",
      EMAIL_TRANSPORT: "local",
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
      AI_API_KEY: "",
      AI_MODEL: "",
    };
    await writeFile(
      file,
      Object.entries(settings)
        .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
        .join("\n") + "\n",
      { flag: "wx", mode: 0o600 },
    );
  }
  validateEnvironment(settings);
  if (settings.APP_ENV !== environment)
    throw new Error("Existing environment file has the wrong APP_ENV.");
  for (const key of ["DATABASE_URL", "MIGRATION_DATABASE_URL"]) {
    const target = new URL(settings[key]);
    if (
      target.hostname !== "127.0.0.1" ||
      target.port !== String(port) ||
      target.pathname !== `/codeverse_${environment}`
    )
      throw new Error("Native setup refuses a connection outside its dedicated local database.");
  }
  const password = (await readFile(`.local/native/${environment}.secret`, "utf8")).trim();
  const admin = new pg.Client({
    host: "127.0.0.1",
    port,
    user: "postgres",
    password,
    database: "postgres",
  });
  await admin.connect();
  for (const [key, role] of [
    ["DATABASE_URL", "codeverse_app"],
    ["MIGRATION_DATABASE_URL", "codeverse_migrator"],
  ]) {
    const credential = decodeURIComponent(new URL(settings[key]).password);
    if (!/^[a-f0-9]{64}$/.test(credential))
      throw new Error("Unexpected generated credential format; refusing role setup.");
    const exists = await admin.query("SELECT 1 FROM pg_roles WHERE rolname=$1", [role]);
    if (!exists.rowCount)
      await admin.query(
        `CREATE ROLE ${role} LOGIN PASSWORD '${credential}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION`,
      );
  }
  const database = `codeverse_${environment}`;
  const exists = await admin.query("SELECT 1 FROM pg_database WHERE datname=$1", [database]);
  if (!exists.rowCount) await admin.query(`CREATE DATABASE ${database} OWNER codeverse_migrator`);
  await admin.query(`REVOKE ALL ON DATABASE ${database} FROM PUBLIC`);
  await admin.query(`GRANT CONNECT ON DATABASE ${database} TO codeverse_app`);
  await admin.end();
  const owner = new pg.Client({ connectionString: settings.MIGRATION_DATABASE_URL });
  await owner.connect();
  await owner.query(
    "REVOKE CREATE ON SCHEMA public FROM PUBLIC; GRANT USAGE ON SCHEMA public TO codeverse_app",
  );
  await owner.query(
    "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO codeverse_app",
  );
  await owner.query(
    "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO codeverse_app",
  );
  await owner.query(
    "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO codeverse_app",
  );
  if (
    (await owner.query("SELECT to_regclass('public.\"_prisma_migrations\"') AS history")).rows[0]
      .history
  )
    await owner.query('REVOKE ALL ON TABLE "_prisma_migrations" FROM codeverse_app');
  await owner.end();
  console.log(
    `${environment}: native PostgreSQL ready on loopback port ${port}; secrets saved only to ignored ${file}.`,
  );
}
