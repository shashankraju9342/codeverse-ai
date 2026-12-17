import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { createTestDatabase } from "../tests/helpers/test-db";

// Isolated, migrated and seeded data only. No native development learner data is changed.
const port = 3002;
const probe = createServer();
await new Promise<void>((resolve, reject) => {
  probe.once("error", reject);
  probe.listen(port, "127.0.0.1", () => probe.close(() => resolve()));
});
const database = await createTestDatabase();
const origin = `http://localhost:${port}`;
const env: NodeJS.ProcessEnv = {
  ...process.env,
  ...database.env,
  NODE_ENV: "development",
  NEXT_PUBLIC_APP_URL: origin,
  PLAYWRIGHT_BASE_URL: origin,
  DISABLE_DEV_MEMORY_RESTART: "1",
};
await mkdir(".local/dsa-browser", { recursive: true });
const log = createWriteStream(".local/dsa-browser/server.log");
let server: ChildProcess | undefined;
try {
  // Preserve an exact read-only inventory from the disposable seeded database.
  const inventory = createWriteStream(".local/dsa-browser/inventory.json");
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["--import", "tsx", "scripts/check-course-inventory.ts"],
      { env, windowsHide: true },
    );
    child.stdout.pipe(inventory);
    child.stderr.pipe(process.stderr);
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`Inventory exit ${code}`)),
    );
  });
  server = spawn(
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
  server.stdout?.pipe(log);
  server.stderr?.pipe(log);
  server.on("error", (error) => console.error(error));
  let ready = false;
  for (let i = 0; i < 90; i++) {
    if (server.exitCode !== null)
      throw new Error(`Dev server exited ${server.exitCode}; see .local/dsa-browser/server.log`);
    try {
      ready = (await fetch(`${origin}/api/health`, { signal: AbortSignal.timeout(2000) })).ok;
    } catch {
      /* still starting */
    }
    if (ready) break;
    await delay(1000);
  }
  if (!ready) throw new Error("Browser server did not become healthy.");
  process.exitCode = await new Promise<number>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        "node_modules/@playwright/test/cli.js",
        "test",
        "tests/e2e/dsa.spec.ts",
        "--reporter=list",
        "--output=.local/dsa-browser/results",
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
  log.end();
  await database.close();
}
