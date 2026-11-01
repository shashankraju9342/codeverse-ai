import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { parse } from "dotenv";

// No private file contents or secret values are printed or written to the manifest.
const candidates = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter(Boolean)
  .sort();
const privatePaths = [".env", ".env.native", ".env.staging", ".local/release/private-check"];
for (const path of privatePaths)
  assert.equal(
    spawnSync("git", ["check-ignore", "--quiet", path]).status,
    0,
    "Private configuration must be Git-ignored.",
  );
const secrets = new Set<string>();
for (const file of privatePaths.slice(0, 3)) {
  const env = parse(await readFile(file));
  for (const [key, value] of Object.entries(env)) {
    if (/SECRET|PASSWORD|API_KEY/.test(key) && value.length >= 16) secrets.add(value);
    if (/DATABASE_URL$/.test(key)) {
      const password = decodeURIComponent(new URL(value).password);
      if (password.length >= 16) secrets.add(password);
    }
  }
}
const files: Record<string, string> = {};
const leaks: string[] = [];
for (const path of candidates) {
  const bytes = await readFile(path);
  const content = bytes.toString("utf8");
  if ([...secrets].some((secret) => content.includes(secret))) leaks.push(path);
  // Reports may record this digest without a self-referential hash.
  if (!path.startsWith("docs/") && !/\.md$/.test(path) && path !== "next-env.d.ts")
    files[path] = createHash("sha256").update(bytes).digest("hex");
}
assert.deepEqual(
  leaks,
  [],
  "Configured secrets detected in Git-visible files; rotate/remove before release.",
);
const sha256 = createHash("sha256").update(JSON.stringify(files)).digest("hex");
const revision = spawnSync("git", ["rev-parse", "--verify", "HEAD"], { encoding: "utf8" });
const commit = revision.status === 0 ? revision.stdout.trim() : null;
const file = ".local/release/source-manifest.json";
if (process.argv.includes("--verify")) {
  const previous = JSON.parse(await readFile(file, "utf8"));
  assert.equal(
    sha256,
    previous.sha256,
    "Source changed since release snapshot; rerun relevant acceptance tests and snapshot.",
  );
} else {
  await mkdir(".local/release", { recursive: true });
  await writeFile(
    file,
    JSON.stringify({ createdAt: new Date().toISOString(), commit, sha256, files }, null, 2),
  );
}
console.log(
  JSON.stringify({
    commit,
    sha256,
    sourceFiles: Object.keys(files).length,
    scannedFiles: candidates.length,
    configuredSecretMatches: leaks.length,
    mode: process.argv.includes("--verify") ? "verified" : "snapshot",
  }),
);
