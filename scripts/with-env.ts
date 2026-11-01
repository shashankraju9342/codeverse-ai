import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { parse } from "dotenv";
import { validateEnvironment } from "../server/environment";

const [environment, script, ...args] = process.argv.slice(2);
if (!["development", "staging"].includes(environment) || !script)
  throw new Error("Usage: npm run with-env -- development|staging <npm-script> [arguments]");
const file = environment === "development" ? ".env.native" : ".env.staging";
const settings = parse(await readFile(file));
if (settings.APP_ENV !== environment)
  throw new Error("Environment file does not match requested environment.");
const env: NodeJS.ProcessEnv = {
  ...process.env,
  ...settings,
  DOTENV_CONFIG_PATH: file,
  NODE_ENV: environment === "staging" ? "production" : "development",
};
validateEnvironment(env);
if (environment === "staging" && ["dev", "dev:lan", "db:seed", "setup:local"].includes(script))
  throw new Error("Development-only command refused in staging.");
if (!process.env.npm_execpath) throw new Error("Run this helper through npm run with-env.");
const child = spawn(
  process.execPath,
  [process.env.npm_execpath, "run", script, ...(args.length ? ["--", ...args] : [])],
  { env, stdio: "inherit" },
);
child.on("exit", (code) => process.exit(code ?? 1));
