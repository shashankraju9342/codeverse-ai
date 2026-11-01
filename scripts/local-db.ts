import "dotenv/config";
import { createServer } from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
if (process.env.NODE_ENV === "production")
  throw new Error("The embedded database is for local development only.");
// Refuse duplicate startup before opening any on-disk database files.
const probe = createServer();
try {
  await new Promise<void>((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(5433, "127.0.0.1", () =>
      probe.close((error) => (error ? reject(error) : resolve())),
    );
  });
} catch {
  console.error(
    "Port 5433 is already in use. Reuse the running database or stop it before starting another. No database files were opened.",
  );
  process.exit(1);
}
const dataPath = process.env.LOCAL_DATABASE_PATH || ".local/postgres";
const db = await PGlite.create(dataPath).catch((error: unknown) => {
  console.error(
    `Could not open local database at ${dataPath}. Existing files were preserved.`,
    error instanceof Error ? error.message : "Unknown startup error",
  );
  process.exit(1);
});
const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 5433, maxConnections: 20 });
try {
  await server.start();
} catch (error) {
  await db.close();
  throw error;
}
console.log("Local development PostgreSQL is listening on 127.0.0.1:5433");
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, async () => {
    await server.stop();
    await db.close();
    process.exit(0);
  });
