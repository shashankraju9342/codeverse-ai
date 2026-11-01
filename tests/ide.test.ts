import "dotenv/config";
import { randomUUID } from "node:crypto";
import { beforeAll, afterAll, expect, it } from "vitest";
import { db } from "../server/db";
import { saveCodingProject, deleteCodingProject, ideCatalog, ideExercise } from "../server/ide";
import { accountExport } from "../server/account-data";
import { languageId } from "../lib/ide/languages";
if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error("Use the isolated restored test database.");
const users = ["ide-" + randomUUID(), "ide-" + randomUUID()];
beforeAll(async () => {
  for (const id of users)
    await db.user.create({ data: { id, name: "IDE fixture", email: id + "@example.test" } });
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});
const input = {
  name: "Hello",
  languageId: "python",
  files: { "main.py": "print('hello')" },
  stdin: "Ada",
};
it("saves real multi-file projects, denies foreign changes and detects concurrent save conflicts", async () => {
  const created = await saveCodingProject(users[0], input);
  await expect(
    saveCodingProject(users[1], { ...input, id: created.id, version: 0 }),
  ).rejects.toThrow("not found");
  await expect(deleteCodingProject(users[1], created.id, 0)).rejects.toThrow("missing");
  const results = await Promise.allSettled(
    ["one", "two"].map((name) =>
      saveCodingProject(users[0], { ...input, id: created.id, version: 0, name }),
    ),
  );
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
  const saved = await db.codingProject.findUniqueOrThrow({ where: { id: created.id } });
  expect(saved.version).toBe(1);
  expect(saved.files).toEqual(input.files);
  await expect(deleteCodingProject(users[0], created.id, 0)).rejects.toThrow("changed");
  expect(await deleteCodingProject(users[0], created.id, 1)).toEqual({ deleted: true });
});
it("rejects unknown adapters, file traversal, oversized data and extra command options", async () => {
  for (const bad of [
    { ...input, languageId: "shell-unrestricted" },
    { ...input, files: { "../secret": "x" } },
    { ...input, stdin: "x".repeat(10001) },
    { ...input, compiler: "bash -c" },
    { ...input, files: {} },
  ])
    await expect(saveCodingProject(users[0], bad)).rejects.toThrow();
});
it("enforces per-account quotas and exports source without mixing accounts", async () => {
  for (let i = 0; i < 40; i++)
    await saveCodingProject(users[0], { ...input, name: `Project ${i}` });
  await expect(saveCodingProject(users[0], input)).rejects.toThrow("limit");
  await saveCodingProject(users[1], { ...input, name: "FOREIGN_SOURCE" });
  let text = "";
  for await (const part of accountExport(users[0])) text += part;
  expect(JSON.parse(text).codingProjects).toHaveLength(40);
  expect(text).not.toContain("FOREIGN_SOURCE");
  await db.user.delete({ where: { id: users[0] } });
  expect(await db.codingProject.count({ where: { userId: users[0] } })).toBe(0);
});
it("derives course coverage from real published content and does not reveal exercise answer keys", async () => {
  const catalog = await ideCatalog();
  expect(
    catalog
      .filter((l) => l.courses.length)
      .map((l) => l.id)
      .sort(),
  ).toEqual(["css", "html", "java", "javascript", "python", "sql"]);
  expect(catalog.find((l) => l.id === "cpp")!.courses).toHaveLength(0);
  expect(languageId("C++")).toBe("cpp");
  const exercise = await db.courseExercise.findFirstOrThrow({ where: { language: "java" } });
  await expect(ideExercise(users[1], exercise.id)).rejects.toThrow("enrollment");
  await db.enrollment.create({ data: { userId: users[1], courseId: "java-programming" } });
  const visible = await ideExercise(users[1], exercise.id);
  expect(visible.language).toBe("java");
  expect(visible).not.toHaveProperty("acceptedAnswers");
  expect(visible).not.toHaveProperty("referenceSolution");
});
