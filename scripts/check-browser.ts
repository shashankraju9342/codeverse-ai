import "dotenv/config";
import assert from "node:assert/strict";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { mkdir, writeFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

// All existing assertions run unchanged. Fresh dev compilers avoid retaining
// every page's compilation state simultaneously on small Windows workstations.
assert.equal(process.env.APP_ENV, "development");
assert(
  /^\/(codeverse_development|codeverse_restore_\d+_[a-f0-9]+)$/.test(
    new URL(process.env.DATABASE_URL!).pathname,
  ),
);
const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const port = Number(new URL(origin).port);
assert([3000, 3002].includes(port) && new URL(origin).hostname === "localhost");
const probe = createServer();
await new Promise<void>((resolve, reject) => {
  probe.once("error", reject);
  probe.listen(port, "127.0.0.1", () => probe.close(() => resolve()));
});
await mkdir(".local/browser-batches", { recursive: true });
const groups = [
  ["ide", "tests/e2e/ide.spec.ts"],
  ["release-journey", "tests/e2e/release.spec.ts"],
  ["courses", "tests/e2e/courses.spec.ts"],
  ...(new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_")
    ? [["day3-browser", "tests/e2e/day3.spec.ts"]]
    : []),
  ["day2-browser", "tests/e2e/day2.spec.ts"],
  ["admin-recovery", "tests/e2e/admin-and-recovery.spec.ts"],
  ["learner-journey", "tests/e2e/core.spec.ts"],
  ["gate", "tests/e2e/gate.spec.ts"],
  [
    "page-workflows",
    "tests/e2e/pages.spec.ts",
    "--grep",
    "mobile navigation|project drafts|lesson navigation|catalog handles",
  ],
  ["public-pages", "tests/e2e/pages.spec.ts", "--grep", "public pages render"],
  ["learner-pages", "tests/e2e/pages.spec.ts", "--grep", "every learner page"],
  ["admin-pages", "tests/e2e/pages.spec.ts", "--grep", "all admin pages"],
  ["preferences", "tests/e2e/pages.spec.ts", "--grep", "preferences, tutor"],
  ["lan-requires-separate-origin", "tests/e2e/lan.spec.ts"],
];
const requested = process.argv.slice(2);
assert(
  requested.every((name) => groups.some((group) => group[0] === name)),
  "Unknown browser batch name.",
);
const selectedGroups = requested.length
  ? groups.filter((group) => requested.includes(group[0]))
  : groups;
let server: ChildProcess | undefined;
let tests: ChildProcess | undefined;
function stop(child: ChildProcess | undefined) {
  if (!child?.pid || child.exitCode !== null) return;
  if (process.platform === "win32")
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  else child.kill("SIGTERM");
}
process.once("SIGINT", () => {
  stop(tests);
  stop(server);
  process.exit(130);
});
process.once("SIGTERM", () => {
  stop(tests);
  stop(server);
  process.exit(143);
});
const results: { group: string; exitCode: number }[] = [];
for (const [name, ...args] of selectedGroups) {
  const log = createWriteStream(`.local/browser-batches/${name}.server.log`);
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "development",
    NODE_OPTIONS: "--max-old-space-size=2048",
    DISABLE_DEV_MEMORY_RESTART: "1",
    LOCAL_NETWORK_ORIGIN: "",
  };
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
    { env, stdio: ["ignore", "pipe", "pipe"] },
  );
  server.stdout?.pipe(log, { end: false });
  server.stderr?.pipe(log, { end: false });
  let exitCode = 1;
  try {
    let ready = false;
    for (let attempt = 0; attempt < 90 && server.exitCode === null; attempt++) {
      try {
        ready = (await fetch(`${origin}/api/health`, { signal: AbortSignal.timeout(1500) })).ok;
      } catch {
        /* Startup still in progress. */
      }
      if (ready) break;
      await delay(500);
    }
    if (!ready)
      throw new Error(
        `${name}: development server did not become healthy; inspect its private local log.`,
      );
    console.log(`\nBrowser batch: ${name}`);
    tests = spawn(
      process.execPath,
      [
        "node_modules/@playwright/test/cli.js",
        "test",
        ...args,
        "--output",
        `.local/browser-batches/${name}`,
        "--reporter",
        "list",
      ],
      { env: { ...env, NODE_ENV: "test" }, stdio: "inherit" },
    );
    exitCode = await new Promise<number>((resolve, reject) => {
      tests!.once("error", reject);
      tests!.once("exit", (code) => resolve(code ?? 1));
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Browser batch failed.");
  } finally {
    stop(tests);
    stop(server);
    log.end();
    await delay(500);
  }
  results.push({ group: name, exitCode });
}
await writeFile(
  `.local/browser-batches/results${requested.length ? `-${requested.join("-")}` : ""}.json`,
  JSON.stringify(results, null, 2),
);
console.log(JSON.stringify(results));
process.exitCode = results.some((result) => result.exitCode !== 0) ? 1 : 0;
