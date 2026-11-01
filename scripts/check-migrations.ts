import "dotenv/config";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import pg from "pg";
assert.equal(
  process.env.APP_ENV,
  "development",
  "Migration fixtures run only in local development.",
);
const password = (await readFile(".local/native/development.secret", "utf8")).trim();
const database = `codeverse_migration_check_${Date.now()}`;
const admin = new pg.Client({
  host: "127.0.0.1",
  port: 5440,
  user: "postgres",
  password,
  database: "postgres",
});
await admin.connect();
await admin.query(`CREATE DATABASE ${database} OWNER codeverse_migrator`);
await admin.end();
const url = new URL(process.env.MIGRATION_DATABASE_URL!);
assert.equal(url.port, "5440");
url.pathname = `/${database}`;
const client = new pg.Client({ connectionString: url.toString() });
await client.connect();
try {
  await client.query(
    await readFile("prisma/migrations/202610070001_initial/migration.sql", "utf8"),
  );
  await client.query(
    `INSERT INTO "User" (id,name,email,"updatedAt") VALUES ('migration-user','Migration fixture','migration@example.test',now()); INSERT INTO "GateBranch" (id,name) VALUES ('migration-cs','CS'); INSERT INTO "GateTest" (id,title,description,"branchId") VALUES ('migration-test','Fixture','Fixture','migration-cs'); INSERT INTO "GateTestAttempt" (id,"userId","testId",snapshot,answers,"expiresAt") VALUES ('migration-attempt','migration-user','migration-test','[]','{"q":{"answer":0,"timeSeconds":5}}',now()+interval '1 hour')`,
  );
  await client.query(
    await readFile("prisma/migrations/202610080001_gate_attempt_saves/migration.sql", "utf8"),
  );
  const row = (
    await client.query('SELECT answers, version, "visitedIds" FROM "GateTestAttempt" WHERE id=$1', [
      "migration-attempt",
    ])
  ).rows[0];
  await client.query(
    await readFile("prisma/migrations/202610120001_expiration_worker/migration.sql", "utf8"),
  );
  assert.equal(
    (
      await client.query('SELECT "submissionReason" FROM "GateTestAttempt" WHERE id=$1', [
        "migration-attempt",
      ])
    ).rows[0].submissionReason,
    null,
  );
  assert.deepEqual(row, {
    answers: { q: { answer: 0, timeSeconds: 5 } },
    version: 0,
    visitedIds: [],
  });
  await client.query(
    await readFile("prisma/migrations/202610140001_course_learning/migration.sql", "utf8"),
  );
  assert.equal(
    (await client.query('SELECT count(*)::int AS n FROM "CourseExercise"')).rows[0].n,
    0,
  );
  await client.query(
    await readFile("prisma/migrations/202610150001_coding_projects/migration.sql", "utf8"),
  );
  await client.query(
    `INSERT INTO "CodingProject" (id,"userId",name,"languageId",files,"updatedAt") VALUES ('migration-code','migration-user','Existing learner project','javascript','{"main.js":"console.log(1)"}',now())`,
  );
  assert.equal(
    (await client.query('SELECT "version" FROM "CodingProject" WHERE id=$1', ["migration-code"]))
      .rows[0].version,
    0,
  );
  assert.equal(
    (await client.query('SELECT count(*)::int AS n FROM "User" WHERE id=$1', ["migration-user"]))
      .rows[0].n,
    1,
  );
  await assert.rejects(
    client.query(
      `INSERT INTO "GateTestAttempt" (id,"userId","testId",snapshot,"expiresAt") VALUES ('duplicate','migration-user','migration-test','[]',now())`,
    ),
    (error: { code: string }) => error.code === "23505",
  );
  console.log(
    `Baseline-to-current migration passed with existing user and saved answer preserved; active-attempt uniqueness enforced. Audit database retained: ${database}`,
  );
} finally {
  await client.end();
}
