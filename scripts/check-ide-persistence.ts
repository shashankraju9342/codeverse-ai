import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { db } from "../server/db";
import { saveCodingProject } from "../server/ide";
assert.equal(process.env.APP_ENV, "staging");
assert.equal(new URL(process.env.DATABASE_URL!).hostname, "127.0.0.1");
assert.equal(new URL(process.env.DATABASE_URL!).pathname, "/codeverse_staging");
const checkpoint = ".local/native/ide-persistence.json";
try {
  if (process.argv[2] === "prepare") {
    const userId = "ide-restart-" + randomUUID();
    await db.user.create({
      data: {
        id: userId,
        name: "Synthetic IDE restart checkpoint",
        email: userId + "@example.test",
      },
    });
    const project = await saveCodingProject(userId, {
      name: "Restart checkpoint",
      languageId: "html",
      files: {
        "index.html": "<h1>Persistent project</h1>",
        "style.css": "h1 { color: purple; }",
        "main.js": "console.log('saved')",
      },
      stdin: "saved input",
    });
    await mkdir(".local/native", { recursive: true });
    await writeFile(checkpoint, JSON.stringify({ userId, project }), { mode: 0o600 });
    console.log(
      "Stored labelled synthetic multi-file IDE project. Restart staging database/backend before verify.",
    );
  } else if (process.argv[2] === "verify") {
    const fixture = JSON.parse(await readFile(checkpoint, "utf8"));
    assert(fixture.userId.startsWith("ide-restart-"));
    const actual = await db.codingProject.findFirstOrThrow({
      where: { id: fixture.project.id, userId: fixture.userId },
    });
    assert.deepEqual(JSON.parse(JSON.stringify(actual)), fixture.project);
    console.log(
      "Exact project files, owner, name, language, stdin, version and timestamps survived restart.",
    );
  } else throw new Error("Use prepare or verify.");
} finally {
  await db.$disconnect();
}
