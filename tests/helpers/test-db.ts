import "dotenv/config";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";
import type { TestProject } from "vitest/node";

export type TestDatabaseEnvironment = Record<string, string>;

declare module "vitest" {
  export interface ProvidedContext {
    testDatabaseEnvironment: TestDatabaseEnvironment;
  }
}

/** Probe PostgreSQL before workers import server/db.ts. Never hide authentication/schema errors. */
export async function postgresAvailable(connectionString: string | undefined): Promise<boolean> {
  if (!connectionString) return false;
  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 1000,
    query_timeout: 1000,
  });
  try {
    await client.connect();
    await client.query("SELECT 1");
    return true;
  } catch (error) {
    const { code, message } = error as NodeJS.ErrnoException;
    if (
      ["ECONNREFUSED", "ENOTFOUND", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH"].includes(
        code ?? "",
      ) ||
      message === "timeout expired" ||
      message === "Connection terminated due to connection timeout"
    )
      return false;
    throw error;
  } finally {
    await client.end();
  }
}

async function seed(script: string, env: TestDatabaseEnvironment, args: string[] = []) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, ["--import", "tsx", script, ...args], {
      cwd: fileURLToPath(new URL("../../", import.meta.url)),
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
      timeout: 120000,
    });
    let output = "";
    child.stdout.on("data", (data: Buffer) => {
      output += data.toString();
    });
    child.stderr.on("data", (data: Buffer) => {
      output += data.toString();
    });
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`${script} failed:\n${output}`)),
    );
  });
}

/** In-memory PostgreSQL, exposed to the existing PrismaPg adapter and raw pg clients. */
export async function createTestDatabase() {
  const { PGlite } = await import("@electric-sql/pglite");
  const { PGLiteSocketServer } = await import("@electric-sql/pglite-socket");
  const database = await PGlite.create();
  const server = new PGLiteSocketServer({
    db: database,
    host: "127.0.0.1",
    port: 0,
    maxConnections: 32,
  });
  const close = async () => {
    try {
      await server.stop();
    } finally {
      await database.close();
    }
  };
  try {
    // Prisma stores timestamps in UTC; PGlite otherwise inherits the host timezone.
    await database.exec("SET TIME ZONE 'UTC'");
    const migrations = new URL("../../prisma/migrations/", import.meta.url);
    for (const entry of (await readdir(migrations, { withFileTypes: true })).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      if (entry.isDirectory()) {
        await database.exec(
          await readFile(new URL(`${entry.name}/migration.sql`, migrations), "utf8"),
        );
      }
    }
    await server.start();
    const url = new URL(`postgresql://postgres@${server.getServerConn()}/postgres`);
    // The socket always targets this in-memory instance. Mark its URL as an isolated
    // test database for the existing destructive-suite guards.
    url.pathname = "/codeverse_restore_pglite";
    const env: TestDatabaseEnvironment = {
      TEST_DB: "pglite",
      DATABASE_URL: url.href,
      MIGRATION_DATABASE_URL: "",
      APP_ENV: "development",
      AUTH_SECRET: randomBytes(32).toString("hex"),
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      EMAIL_TRANSPORT: "local",
      LOCAL_NETWORK_ORIGIN: "",
      RESEND_API_KEY: "",
      // Integration fixtures configure mock providers explicitly, independent of local .env keys.
      AI_API_KEY: "",
      GEMINI_API_KEY: "",
      STUDY_AI_PROVIDER: "",
      CURSOR_API_KEY: "",
      CURSOR_CLOUD_ENABLED: "",
    };
    await seed("prisma/seed.ts", env, ["--content-only"]);
    await seed("prisma/seed-gate.ts", env);
    await seed("prisma/seed-courses.ts", env);
    return { env, close };
  } catch (error) {
    await close();
    throw error;
  }
}

export default async function setup(project: TestProject) {
  const mode = process.env.TEST_DB ?? "auto";
  if (!["auto", "pglite", "postgres", "none"].includes(mode)) {
    throw new Error("TEST_DB must be auto, pglite, postgres, or none.");
  }
  if (mode === "none") {
    project.provide("testDatabaseEnvironment", {});
    return;
  }
  if (mode !== "pglite" && (await postgresAvailable(process.env.DATABASE_URL))) {
    project.provide("testDatabaseEnvironment", {});
    return;
  }
  if (mode === "postgres") throw new Error("TEST_DB=postgres requires a reachable DATABASE_URL.");
  const database = await createTestDatabase();
  project.provide("testDatabaseEnvironment", database.env);
  console.info("[test-db] Using migrated, seeded in-memory PGlite (temporary loopback port).");
  return database.close;
}
