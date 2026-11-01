import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { parse } from "dotenv";
import pg from "pg";
import assert from "node:assert/strict";
const mode = process.argv[2] ?? "unit";
const file = ".local/ai-test.env";
async function run(args: string[], env: NodeJS.ProcessEnv) {
  const result = await new Promise<number>((resolve, reject) => {
    const child = spawn(process.execPath, args, { env, stdio: "inherit", windowsHide: true });
    child.on("error", reject);
    child.on("exit", (code) => resolve(code ?? 1));
  });
  if (result) process.exit(result);
}
if (mode === "embedded") {
  const { PGlite } = await import("@electric-sql/pglite");
  const { PGLiteSocketServer } = await import("@electric-sql/pglite-socket");
  const name = `codeverse_restore_${Date.now()}_${randomBytes(3).toString("hex")}`;
  const directory = `.local/${name}`;
  await mkdir(directory);
  const database = await PGlite.create(directory);
  for (const migration of (await readdir("prisma/migrations", { withFileTypes: true }))
    .filter((x) => x.isDirectory())
    .map((x) => x.name)
    .sort()) {
    await database.exec(await readFile(`prisma/migrations/${migration}/migration.sql`, "utf8"));
    console.log(`Applied ${migration} in isolated PGlite fixture.`);
  }
  const socket = new PGLiteSocketServer({
    db: database,
    host: "127.0.0.1",
    port: 5436,
    maxConnections: 20,
  });
  await socket.start();
  const values = {
    APP_ENV: "development",
    DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:5436/${name}`,
    MIGRATION_DATABASE_URL: "",
    AUTH_SECRET: randomBytes(40).toString("hex"),
    NEXT_PUBLIC_APP_URL: "http://localhost:3003",
    PLAYWRIGHT_BASE_URL: "http://localhost:3003",
    EMAIL_TRANSPORT: "local",
    EMAIL_FROM: "Codeverse <test@example.test>",
    AI_API_KEY: "",
    AI_MODEL: "",
    GEMINI_API_KEY: "",
    GEMINI_MODEL: "",
    STUDY_AI_PROVIDER: "",
    CURSOR_API_KEY: "",
    CURSOR_CLOUD_ENABLED: "false",
    LOCAL_NETWORK_ORIGIN: "",
    RESEND_API_KEY: "",
  };
  await writeFile(
    file,
    Object.entries(values)
      .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
      .join("\n"),
  );
  console.log(
    "Isolated PGlite fixture listening on 127.0.0.1:5436; no existing database was opened.",
  );
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.on(signal, async () => {
      await socket.stop();
      await database.close();
      process.exit(0);
    });
} else if (mode === "prepare") {
  const base = parse(await readFile(".env.native"));
  const target = new URL(base.MIGRATION_DATABASE_URL);
  assert.equal(target.hostname, "127.0.0.1");
  assert.equal(target.port, "5440");
  const name = `codeverse_restore_${Date.now()}_${randomBytes(3).toString("hex")}`;
  const admin = new pg.Client({
    host: "127.0.0.1",
    port: 5440,
    user: "postgres",
    database: "postgres",
    password: (await readFile(".local/native/development.secret", "utf8")).trim(),
  });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE ${name} OWNER codeverse_migrator`);
  } finally {
    await admin.end();
  }
  target.pathname = `/${name}`;
  const values = {
    APP_ENV: "development",
    DATABASE_URL: target.toString(),
    MIGRATION_DATABASE_URL: target.toString(),
    AUTH_SECRET: randomBytes(40).toString("hex"),
    NEXT_PUBLIC_APP_URL: "http://localhost:3003",
    PLAYWRIGHT_BASE_URL: "http://localhost:3003",
    EMAIL_TRANSPORT: "local",
    EMAIL_FROM: "Codeverse <test@example.test>",
    AI_API_KEY: "",
    AI_MODEL: "",
    GEMINI_API_KEY: "",
    GEMINI_MODEL: "",
    STUDY_AI_PROVIDER: "",
    CURSOR_API_KEY: "",
    CURSOR_CLOUD_ENABLED: "false",
    LOCAL_NETWORK_ORIGIN: "",
    RESEND_API_KEY: "",
  };
  await mkdir(".local", { recursive: true });
  await writeFile(
    file,
    Object.entries(values)
      .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
      .join("\n"),
  );
  await run(["node_modules/prisma/build/index.js", "migrate", "deploy"], {
    ...process.env,
    ...values,
    NODE_ENV: "development",
    DOTENV_CONFIG_PATH: file,
  });
  console.log(
    `Created isolated test database ${name}. Existing databases were not migrated or seeded.`,
  );
} else if (mode === "unit") {
  await run(["node_modules/vitest/vitest.mjs", "run", "tests/ai-workspace.test.ts"], {
    ...process.env,
    NODE_ENV: "test",
  });
} else {
  const settings = parse(await readFile(file));
  assert.match(new URL(settings.DATABASE_URL).pathname, /^\/codeverse_restore_\d+_[a-f0-9]+$/);
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...settings,
    GEMINI_API_KEY: "",
    GEMINI_MODEL: "",
    STUDY_AI_PROVIDER: "",
    NODE_ENV: "development",
    DOTENV_CONFIG_PATH: file,
    DISABLE_DEV_MEMORY_RESTART: "1",
  };
  if (mode === "integration")
    await run(
      ["node_modules/vitest/vitest.mjs", "run", "tests/notebooks.integration.test.ts"],
      env,
    );
  else if (mode === "serve")
    await run(
      [
        "node_modules/next/dist/bin/next",
        "dev",
        "--webpack",
        "--hostname",
        "127.0.0.1",
        "--port",
        "3003",
      ],
      env,
    );
  else if (mode === "e2e")
    await run(
      ["node_modules/@playwright/test/cli.js", "test", "tests/e2e/ai-workspace.spec.ts"],
      env,
    );
  else throw new Error("Use embedded, prepare, unit, integration, serve or e2e.");
}
