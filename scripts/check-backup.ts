import assert from "node:assert/strict";
import { readFile, writeFile, readdir } from "node:fs/promises";
import { randomUUID, createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import pg from "pg";

// Only creates a deliberately damaged copy. Never alters or removes a valid backup.
const root = ".local/backups/staging";
const names = (await readdir(root)).filter((name) => /^\d+-[a-f0-9-]+\.dump\.enc$/.test(name));
let source: string | undefined;
for (const name of names.sort().reverse()) {
  const manifest = JSON.parse(await readFile(`${root}/${name}.json`, "utf8"));
  if (
    createHash("sha256")
      .update(await readFile(`${root}/${name}`))
      .digest("hex") === manifest.sha256
  ) {
    source = name;
    break;
  }
}
assert(source, "Create a staging backup first.");
const bytes = await readFile(`${root}/${source}`);
bytes[0] ^= 1;
const damaged = `${Date.now()}-${randomUUID()}.dump.enc`;
await writeFile(`${root}/${damaged}`, bytes, { flag: "wx", mode: 0o600 });
await writeFile(`${root}/${damaged}.json`, await readFile(`${root}/${source}.json`), {
  flag: "wx",
  mode: 0o600,
});
const client = new pg.Client({
  host: "127.0.0.1",
  port: 5441,
  user: "postgres",
  database: "postgres",
  password: (await readFile(".local/native/staging.secret", "utf8")).trim(),
});
await client.connect();
try {
  const list = async () =>
    (await client.query("SELECT datname FROM pg_database ORDER BY datname")).rows;
  const before = await list();
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/backup.ts", "staging", "restore-check", damaged],
    { encoding: "utf8", timeout: 60000 },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /backup-failed/);
  assert.deepEqual(await list(), before, "Corrupt backups must fail before creating a database.");
  console.log(
    JSON.stringify({
      corruptBackupRejected: true,
      noDatabaseCreated: true,
      validBackupUnchanged: true,
    }),
  );
} finally {
  await client.end();
}
