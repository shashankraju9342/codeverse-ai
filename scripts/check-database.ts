import "dotenv/config";
import assert from "node:assert/strict";
import pg from "pg";
import { readdir } from "node:fs/promises";
const owner = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
await owner.connect();
// Prisma history belongs only to the migrator, never the request-serving role.
await owner.query('REVOKE ALL ON TABLE "_prisma_migrations" FROM codeverse_app');
const migrations = await owner.query(
  'SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY migration_name',
);
const expectedMigrations = (await readdir("prisma/migrations", { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
assert.deepEqual(
  migrations.rows.map((row) => row.migration_name),
  expectedMigrations,
);
assert(migrations.rows.every((row) => row.finished_at && !row.rolled_back_at));
const constraints = await owner.query(
  "SELECT count(*)::int AS total FROM pg_constraint WHERE contype='f' AND connamespace='public'::regnamespace",
);
assert(constraints.rows[0].total > 30);
await owner.end();
const app = new pg.Client({ connectionString: process.env.DATABASE_URL });
await app.connect();
try {
  const state = (
    await app.query(
      "SELECT version(), current_database() AS database, current_user AS role, rolsuper, rolcreatedb, rolcreaterole FROM pg_roles WHERE rolname=current_user",
    )
  ).rows[0];
  assert.match(state.version, /^PostgreSQL 17\./);
  assert(!state.rolsuper && !state.rolcreatedb && !state.rolcreaterole);
  assert.equal(state.database, `codeverse_${process.env.APP_ENV}`);
  assert.equal(state.role, "codeverse_app");
  await assert.rejects(
    app.query("CREATE TABLE public.forbidden_runtime_table(id int)"),
    (error: { code: string }) => error.code === "42501",
  );
  await assert.rejects(
    app.query('SELECT * FROM "_prisma_migrations"'),
    (error: { code: string }) => error.code === "42501",
  );
  const counts = (
    await app.query(
      'SELECT (SELECT count(*)::int FROM "Course") AS courses, (SELECT count(*)::int FROM "GateQuestion") AS questions, (SELECT count(*)::int FROM "GateTest") AS tests',
    )
  ).rows[0];
  assert(counts.courses >= 8 && counts.questions >= 93 && counts.tests >= 5);
  console.log(
    JSON.stringify({
      environment: process.env.APP_ENV,
      version: state.version,
      database: state.database,
      role: state.role,
      migrations: migrations.rows.map((row) => row.migration_name),
      foreignKeys: constraints.rows[0].total,
      counts,
      runtimeDDL: "denied",
      migrationHistoryAccess: "denied",
    }),
  );
} finally {
  await app.end();
}
