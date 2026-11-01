import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { createReadStream, createWriteStream } from "node:fs";
import { randomBytes, createCipheriv, createDecipheriv, createHash, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { pipeline } from "node:stream/promises";
import { resolve, basename } from "node:path";
import pg from "pg";
import { parse } from "dotenv";

// Local native clusters only. Never accepts an existing restoration target.
const [environment, operation = "create", input] = process.argv.slice(2);
if (!["development", "staging"].includes(environment))
  throw new Error("Select development or staging.");
const port = environment === "development" ? 5440 : 5441;
const database = `codeverse_${environment}`;
const root = resolve(".local/backups", environment);
const keyPath = resolve(".local/backup-keys", `${environment}.key`);
await mkdir(root, { recursive: true });
await mkdir(resolve(".local/backup-keys"), { recursive: true });
const adminPassword = (await readFile(`.local/native/${environment}.secret`, "utf8")).trim();
const connection = {
  host: "127.0.0.1",
  port,
  user: "postgres",
  password: adminPassword,
  connectionTimeoutMillis: 10000,
};
function docker(args: string[]) {
  const child = spawn(
    "docker",
    ["compose", "-f", "compose.native.yaml", "exec", "-T", environment, ...args],
    { stdio: ["pipe", "pipe", "pipe"] },
  );
  // pg_dump/restore diagnostics may include row contents. Only expose status.
  child.stderr.resume();
  const done = new Promise<void>((accept, reject) => {
    child.once("error", () => reject(new Error("Backup process could not start")));
    child.once("close", (code) =>
      code === 0 ? accept() : reject(new Error(`Backup process failed (${code})`)),
    );
  });
  return { child, done };
}
async function fingerprint(client: pg.Client) {
  const tables = (
    await client.query(
      "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename",
    )
  ).rows;
  const result: Record<string, { count: number; checksum: string }> = {};
  for (const { tablename } of tables) {
    if (!/^[A-Za-z_][A-Za-z_0-9]*$/.test(tablename)) throw new Error("Unexpected table name");
    const row = (
      await client.query(
        `SELECT count(*)::int AS count, md5(COALESCE(string_agg(row_to_json(t)::text, E'\\n' ORDER BY row_to_json(t)::text COLLATE "C"),'')) AS checksum FROM "${tablename}" t`,
      )
    ).rows[0];
    result[tablename] = row;
  }
  return result;
}
try {
  if (operation === "create") {
    try {
      await writeFile(keyPath, randomBytes(32), { flag: "wx", mode: 0o600 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    const key = await readFile(keyPath);
    if (key.length !== 32) throw new Error("Invalid encryption key");
    const id = `${Date.now()}-${randomUUID()}`;
    const artifact = resolve(root, `${id}.dump.enc`);
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const client = new pg.Client({ ...connection, database });
    await client.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      const snapshot = (await client.query("SELECT pg_export_snapshot() AS snapshot")).rows[0]
        .snapshot;
      const expected = await fingerprint(client);
      const { child, done } = docker([
        "pg_dump",
        "-U",
        "postgres",
        "-Fc",
        "--no-owner",
        "--no-acl",
        `--snapshot=${snapshot}`,
        database,
      ]);
      child.stdin.end();
      await Promise.all([
        pipeline(child.stdout, cipher, createWriteStream(artifact, { flags: "wx", mode: 0o600 })),
        done,
      ]);
      await client.query("COMMIT");
      const hash = createHash("sha256");
      let bytes = 0;
      for await (const chunk of createReadStream(artifact)) {
        hash.update(chunk);
        bytes += chunk.length;
      }
      if (!bytes) throw new Error("Empty backup");
      await writeFile(
        `${artifact}.json`,
        JSON.stringify(
          {
            version: 1,
            environment,
            database,
            createdAt: new Date().toISOString(),
            iv: iv.toString("hex"),
            tag: cipher.getAuthTag().toString("hex"),
            sha256: hash.digest("hex"),
            bytes,
            tables: expected,
          },
          null,
          2,
        ),
        { flag: "wx", mode: 0o600 },
      );
      const expired = (await readdir(root)).filter(
        (name) =>
          /^\d+-.*\.dump\.enc\.json$/.test(name) &&
          Number(name.split("-")[0]) < Date.now() - 30 * 86400000,
      ).length;
      console.log(
        JSON.stringify({
          event: "backup-created",
          environment,
          artifact,
          bytes,
          tables: Object.keys(expected).length,
          retentionDays: 30,
          expiredArtifactsForOperatorReview: expired,
        }),
      );
    } finally {
      await client.end();
    }
  } else if (operation === "restore-check") {
    if (!input || basename(input) !== input || !/^\d+-[a-f0-9-]+\.dump\.enc$/.test(input))
      throw new Error("Supply an artifact filename from the selected environment");
    const artifact = resolve(root, input);
    const manifest = JSON.parse(await readFile(`${artifact}.json`, "utf8"));
    if (
      manifest.environment !== environment ||
      manifest.database !== database ||
      manifest.version !== 1
    )
      throw new Error("Backup environment mismatch");
    const key = await readFile(keyPath);
    // Authenticate the complete ciphertext before feeding any SQL to PostgreSQL.
    const validation = createDecipheriv("aes-256-gcm", key, Buffer.from(manifest.iv, "hex"));
    validation.setAuthTag(Buffer.from(manifest.tag, "hex"));
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(artifact)) {
      hash.update(chunk);
      validation.update(chunk);
    }
    validation.final();
    if (hash.digest("hex") !== manifest.sha256) throw new Error("Backup checksum mismatch");
    const target = `codeverse_restore_${Date.now()}_${randomBytes(3).toString("hex")}`;
    const admin = new pg.Client({ ...connection, database: "postgres" });
    await admin.connect();
    try {
      await admin.query(`CREATE DATABASE ${target}`);
      await admin.query(`REVOKE ALL ON DATABASE ${target} FROM PUBLIC`);
    } finally {
      await admin.end();
    }
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(manifest.iv, "hex"));
    decipher.setAuthTag(Buffer.from(manifest.tag, "hex"));
    const { child, done } = docker([
      "pg_restore",
      "-U",
      "postgres",
      "--exit-on-error",
      "--single-transaction",
      "--no-owner",
      "--no-acl",
      "-d",
      target,
    ]);
    child.stdout.resume();
    await Promise.all([pipeline(createReadStream(artifact), decipher, child.stdin), done]);
    const restored = new pg.Client({ ...connection, database: target });
    await restored.connect();
    try {
      const actual = await fingerprint(restored);
      if (JSON.stringify(actual) !== JSON.stringify(manifest.tables))
        throw new Error("Restored data differs from the source snapshot");
      await restored.query(
        `GRANT CONNECT ON DATABASE ${target} TO codeverse_app; GRANT USAGE ON SCHEMA public TO codeverse_app; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO codeverse_app; GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO codeverse_app; REVOKE ALL ON TABLE "_prisma_migrations" FROM codeverse_app`,
      );
      const source = parse(
        await readFile(environment === "development" ? ".env.native" : ".env.staging"),
      );
      const url = new URL(source.DATABASE_URL);
      url.pathname = `/${target}`;
      const settings = {
        APP_ENV: "development",
        DATABASE_URL: url.href,
        MIGRATION_DATABASE_URL: "",
        DEMO_PASSWORD: "",
        AUTH_SECRET: randomBytes(36).toString("hex"),
        NEXT_PUBLIC_APP_URL: "http://localhost:3002",
        EMAIL_TRANSPORT: "local",
        RESEND_API_KEY: "",
        GOOGLE_CLIENT_ID: "",
        GOOGLE_CLIENT_SECRET: "",
        AI_API_KEY: "",
        LOCAL_NETWORK_ORIGIN: "",
      };
      await writeFile(
        ".local/day3-test.env",
        Object.entries(settings)
          .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
          .join("\n"),
        { mode: 0o600 },
      );
      console.log(
        JSON.stringify({
          event: "restore-verified",
          environment,
          database: target,
          tables: Object.keys(actual).length,
          allTableCountsAndChecksumsMatch: true,
          testEnvironment: ".local/day3-test.env",
        }),
      );
    } finally {
      await restored.end();
    }
  } else throw new Error("Use create or restore-check");
} catch {
  console.error(
    JSON.stringify({
      event: "backup-failed",
      operation,
      environment,
      time: new Date().toISOString(),
    }),
  );
  process.exitCode = 1;
}
