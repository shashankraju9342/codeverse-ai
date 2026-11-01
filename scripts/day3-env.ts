import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { parse } from "dotenv";
const env = parse(await readFile(".local/day3-test.env"));
const target = new URL(env.DATABASE_URL);
if (target.hostname !== "127.0.0.1" || !/^\/codeverse_restore_\d+_[a-f0-9]+$/.test(target.pathname))
  throw new Error("Day 3 checks require the isolated restoration database.");
const [script, ...args] = process.argv.slice(2);
if (!script || !process.env.npm_execpath) throw new Error("Use npm run day3 -- <script> [args]");
const child = spawn(
  process.execPath,
  [process.env.npm_execpath, "run", script, ...(args.length ? ["--", ...args] : [])],
  {
    env: {
      ...process.env,
      ...env,
      MIGRATION_DATABASE_URL: "",
      DEMO_PASSWORD: "",
      PLAYWRIGHT_BASE_URL: "http://localhost:3002",
      // LAN acceptance is an explicit opt-in, not a restored environment default.
      LOCAL_NETWORK_ORIGIN: process.env.LOCAL_NETWORK_ORIGIN ?? "",
      DOTENV_CONFIG_PATH: ".local/day3-test.env",
      EMAIL_TRANSPORT: "local",
      RESEND_API_KEY: "",
      NODE_ENV: "development",
      NODE_OPTIONS: "--max-old-space-size=2048",
      DISABLE_DEV_MEMORY_RESTART: "1",
    },
    stdio: "inherit",
  },
);
child.on("exit", (code) => process.exit(code ?? 1));
