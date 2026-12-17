import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createServer as probeServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { parse } from "dotenv";
import pg, { type ClientConfig } from "pg";
import { createTestDatabase } from "../tests/helpers/test-db";

// Isolated, migrated and seeded data only. No native development learner data is changed.
const port = 3004;
const fixturePath = ".local/video-browser/fixture.webm";
const originalTypes = await readFile("next-env.d.ts", "utf8");
const originalConfig = await readFile("tsconfig.json", "utf8");
for (const checkPort of [port, port + 1]) {
  const probe = probeServer();
  await new Promise<void>((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(checkPort, "127.0.0.1", () => probe.close(() => resolve()));
  });
}
await mkdir(".local/video-browser", { recursive: true });
const generated = spawnSync(
  "ffmpeg",
  [
    "-y",
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=640x360:rate=24",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440",
    "-t",
    "20",
    "-c:v",
    "libvpx",
    "-b:v",
    "300k",
    "-c:a",
    "libopus",
    "-shortest",
    "-metadata",
    "title=Codeverse synthetic video fixture",
    fixturePath,
  ],
  { encoding: "utf8", windowsHide: true },
);
if (generated.error || generated.status !== 0)
  throw new Error(
    `ffmpeg is required to generate the 20-second browser video fixture.\n${
      generated.error?.message ?? generated.stderr
    }`,
  );
const fixture = await stat(fixturePath);
const mediaLog = createWriteStream(".local/video-browser/media.log");
const media = createServer((request, response) => {
  mediaLog.write(
    `${new Date().toISOString()} ${request.method} ${request.url} ${
      request.headers.range ?? ""
    }\n`,
  );
  if (request.url !== "/fixture.webm") {
    response.writeHead(404, { "Content-Type": "text/plain" });
    response.end("Not found");
    return;
  }
  serveMedia(request, response, fixture.size, fixturePath);
});
await new Promise<void>((resolve, reject) => {
  media.once("error", reject);
  media.listen(0, "127.0.0.1", resolve);
});
const mediaAddress = media.address();
if (!mediaAddress || typeof mediaAddress === "string")
  throw new Error("The fixture media server did not expose a port.");
const mediaOrigin = `http://127.0.0.1:${mediaAddress.port}`;

function serveMedia(
  request: IncomingMessage,
  response: ServerResponse,
  size: number,
  path: string,
) {
  const headers: Record<string, string | number> = {
    "Content-Type": "video/webm",
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
  };
  const range = request.headers.range;
  if (!range) {
    response.writeHead(200, { ...headers, "Content-Length": size });
    if (request.method === "HEAD") response.end();
    else createReadStream(path).pipe(response);
    return;
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match) {
    response.writeHead(416, { ...headers, "Content-Range": `bytes */${size}` });
    response.end();
    return;
  }
  let start = match[1] ? Number(match[1]) : 0;
  let end = match[2] ? Number(match[2]) : size - 1;
  if (!match[1] && match[2]) {
    start = Math.max(0, size - Number(match[2]));
    end = size - 1;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) {
    response.writeHead(416, { ...headers, "Content-Range": `bytes */${size}` });
    response.end();
    return;
  }
  end = Math.min(end, size - 1);
  response.writeHead(206, {
    ...headers,
    "Content-Range": `bytes ${start}-${end}/${size}`,
    "Content-Length": end - start + 1,
  });
  if (request.method === "HEAD") response.end();
  else createReadStream(path, { start, end }).pipe(response);
}

function runCommand(args: string[], env: Record<string, string | undefined>) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      env: { ...process.env, ...env } as NodeJS.ProcessEnv,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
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
      code === 0 ? resolve() : reject(new Error(`${args.join(" ")} failed:\n${output}`)),
    );
  });
}

/** Prefer a disposable database on the real local PostgreSQL server; PGlite is only a fallback. */
async function createVideoBrowserDatabase() {
  let name: string | null = null;
  let adminOptions: ClientConfig | null = null;
  const drop = async () => {
    if (!name || !adminOptions) return;
    const admin = new pg.Client({ ...adminOptions, database: "postgres" });
    await admin.connect();
    try {
      await admin.query(
        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1",
        [name],
      );
      await admin.query(`DROP DATABASE IF EXISTS ${name}`);
    } finally {
      await admin.end();
    }
    name = null;
  };
  try {
    const native = parse(await readFile(".env.native", "utf8"));
    if (!native.MIGRATION_DATABASE_URL) return null;
    const base = new URL(native.MIGRATION_DATABASE_URL);
    if (base.hostname !== "127.0.0.1" || base.port !== "5440") return null;
    const password = (await readFile(".local/native/development.secret", "utf8")).trim();
    adminOptions = {
      host: base.hostname,
      port: Number(base.port),
      user: "postgres",
      password,
    };
    name = `codeverse_restore_${Date.now()}_${randomBytes(3).toString("hex")}`;
    const admin = new pg.Client({ ...adminOptions, database: "postgres" });
    await admin.connect();
    try {
      await admin.query(`CREATE DATABASE ${name} OWNER codeverse_migrator`);
    } finally {
      await admin.end();
    }
    const url = new URL(base);
    url.pathname = `/${name}`;
    const env = {
      APP_ENV: "development",
      NODE_ENV: "development",
      DATABASE_URL: url.toString(),
      MIGRATION_DATABASE_URL: url.toString(),
      AUTH_SECRET: randomBytes(32).toString("hex"),
      EMAIL_TRANSPORT: "local",
      LOCAL_NETWORK_ORIGIN: "",
      RESEND_API_KEY: "",
      AI_API_KEY: "",
      GEMINI_API_KEY: "",
      STUDY_AI_PROVIDER: "",
      CURSOR_API_KEY: "",
      CURSOR_CLOUD_ENABLED: "",
    };
    await runCommand(["node_modules/prisma/build/index.js", "migrate", "deploy"], env);
    await runCommand(["--import", "tsx", "prisma/seed.ts", "--content-only"], env);
    await runCommand(["--import", "tsx", "prisma/seed-gate.ts"], env);
    await runCommand(["--import", "tsx", "prisma/seed-courses.ts"], env);
    console.log(`[video-browser] Using isolated PostgreSQL database ${name}.`);
    return { env, close: drop, label: name };
  } catch (error) {
    console.warn(
      `[video-browser] Isolated PostgreSQL unavailable (${
        error instanceof Error ? error.message : error
      }); falling back to PGlite.`,
    );
    await drop().catch(() => undefined);
    return null;
  }
}

const database = (await createVideoBrowserDatabase()) ?? (await createTestDatabase());
const origin = `http://127.0.0.1:${port}`;
const env: NodeJS.ProcessEnv = {
  ...process.env,
  ...database.env,
  NODE_ENV: "development",
  NEXT_PUBLIC_APP_URL: origin,
  PLAYWRIGHT_BASE_URL: origin,
  DISABLE_DEV_MEMORY_RESTART: "1",
  PGLITE_POOL_MAX: "1",
  COURSE_BROWSER_TEST: "1",
  VIDEO_HOST_ALLOWLIST: mediaOrigin,
  VIDEO_BROWSER_FIXTURE_URL: `${mediaOrigin}/fixture.webm`,
};
mediaLog.write(
  `fixture ${fixturePath} ${fixture.size} bytes\nmedia origin ${mediaOrigin}\napp origin ${origin}\n`,
);
const log = createWriteStream(".local/video-browser/server.log");
let server: ChildProcess | undefined;
function startServer() {
  const child = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "--webpack",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(port),
    ],
    { env, windowsHide: true },
  );
  child.stdout?.pipe(log);
  child.stderr?.pipe(log);
  child.on("error", (error) => console.error(error));
  return child;
}
async function waitForHealth(child: ChildProcess) {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) break;
    try {
      ready = (await fetch(`${origin}/api/health`, { signal: AbortSignal.timeout(2000) })).ok;
    } catch {
      /* still starting */
    }
    if (ready) break;
    await delay(1000);
  }
  return ready;
}
let advisoryRestarted = false;
async function ensureServer() {
  let child = startServer();
  let ready = await waitForHealth(child);
  if (!ready && child.exitCode !== null && !advisoryRestarted) {
    advisoryRestarted = true;
    log.write("Next dev stopped for the security advisory; restarting once.\n");
    child = startServer();
    ready = await waitForHealth(child);
  }
  if (!ready)
    throw new Error(
      `Dev server exited ${child.exitCode}; see .local/video-browser/server.log`,
    );
  return child;
}
try {
  server = await ensureServer();
  // Next 16 can stop once to show an upgrade advisory after becoming healthy.
  await delay(2500);
  if (server.exitCode !== null) {
    advisoryRestarted = true;
    log.write("Next dev stopped for the security advisory after startup; restarting once.\n");
    server = await ensureServer();
  }
  process.exitCode = await new Promise<number>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        "node_modules/@playwright/test/cli.js",
        "test",
        "tests/e2e/video-learning.spec.ts",
        "--reporter=list",
        "--output=.local/video-browser/results",
      ],
      { env, stdio: "inherit", windowsHide: true },
    );
    child.on("error", reject);
    child.on("close", (code) => resolve(code ?? 1));
  });
} finally {
  if (server?.pid && server.exitCode === null) {
    if (process.platform === "win32")
      spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore",
      });
    else server.kill("SIGTERM");
  }
  await new Promise<void>((resolve) => media.close(() => resolve()));
  mediaLog.end();
  log.end();
  await database.close();
  // Next generates route types and adds distDir includes. Restore only recognized
  // generator edits; preserve any unrelated concurrent editor changes.
  const currentTypes = await readFile("next-env.d.ts", "utf8");
  if (currentTypes.replaceAll("./.next-course-test/", "./.next/") === originalTypes)
    await writeFile("next-env.d.ts", originalTypes);
  const currentConfig = JSON.parse(await readFile("tsconfig.json", "utf8"));
  currentConfig.include = currentConfig.include.filter(
    (entry: string) => !entry.startsWith(".next-course-test/"),
  );
  if (JSON.stringify(currentConfig) === JSON.stringify(JSON.parse(originalConfig)))
    await writeFile("tsconfig.json", originalConfig);
}
