import { z } from "zod";
import { db } from "./db";
import { assert } from "./errors";
import { transaction } from "./transactions";
import { language, languageId, languages, limits } from "@/lib/ide/languages";
export const projectSchema = z
  .object({
    id: z.string().min(1).max(120).optional(),
    version: z.number().int().nonnegative().optional(),
    name: z.string().trim().min(1).max(80),
    languageId: z.string().refine((id) => Boolean(language(id)) && language(id)!.id === id),
    files: z
      .record(
        z.string().regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,79}$/),
        z.string().max(limits.sourceBytes),
      )
      .refine(
        (files) =>
          Object.keys(files).length > 0 &&
          Object.keys(files).length <= 8 &&
          Buffer.byteLength(JSON.stringify(files)) <= 240000,
      ),
    stdin: z.string().refine((s) => Buffer.byteLength(s) <= limits.inputBytes),
  })
  .strict();
export async function saveCodingProject(userId: string, raw: unknown) {
  const data = projectSchema.parse(raw);
  return transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
    if (data.id) {
      const saved = await tx.codingProject.findFirst({ where: { id: data.id, userId } });
      assert(saved, "Project not found.", 404);
      assert(
        data.version === saved.version,
        "A newer version was saved. Reopen it or save your edits as a copy.",
        409,
      );
      return tx.codingProject.update({
        where: { id: saved.id },
        data: {
          name: data.name,
          languageId: data.languageId,
          files: data.files,
          stdin: data.stdin,
          version: { increment: 1 },
        },
      });
    }
    assert(
      (await tx.codingProject.count({ where: { userId } })) < 40,
      "Project limit reached (40). Download and remove an old project first.",
      409,
    );
    return tx.codingProject.create({
      data: {
        userId,
        name: data.name,
        languageId: data.languageId,
        files: data.files,
        stdin: data.stdin,
      },
    });
  });
}
export async function deleteCodingProject(userId: string, id: string, version: number) {
  const removed = await db.codingProject.deleteMany({ where: { id, userId, version } });
  assert(removed.count === 1, "Project missing or changed. Reload before deleting.", 409);
  return { deleted: true };
}
export async function ideCatalog() {
  const courses = await db.course.findMany({
    where: { published: true },
    select: {
      title: true,
      slug: true,
      skills: true,
      modules: {
        where: { status: "PUBLISHED" },
        select: {
          lessons: {
            where: { status: "PUBLISHED" },
            select: { content: true, exercises: { select: { language: true } } },
          },
        },
      },
    },
  });
  const projects = await db.project.findMany({ select: { title: true, technologies: true } });
  return languages.map((l) => ({
    ...l,
    courses: courses
      .filter((c) => {
        const values = [
          ...c.skills,
          ...c.modules.flatMap((m) =>
            m.lessons.flatMap((lesson) => [
              ...lesson.exercises.map((e) => e.language),
              ...Array.from(lesson.content.matchAll(/```([\w+#-]+)/g), (match) => match[1]),
            ]),
          ),
        ];
        return values.some((v) => languageId(v) === l.id);
      })
      .map((c) => ({ title: c.title, slug: c.slug })),
    projects: projects
      .filter((p) => p.technologies.some((v) => languageId(v) === l.id))
      .map((p) => p.title),
  }));
}
export async function ideExercise(userId: string, id: string) {
  const e = await db.courseExercise.findFirst({
    where: {
      id,
      lesson: {
        status: "PUBLISHED",
        module: {
          status: "PUBLISHED",
          course: { published: true, enrollments: { some: { userId } } },
        },
      },
    },
    select: {
      id: true,
      title: true,
      language: true,
      statement: true,
      starterCode: true,
      examples: true,
      hints: true,
      evaluationMode: true,
      lessonId: true,
      lesson: { select: { module: { select: { course: { select: { slug: true } } } } } },
      submissions: {
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { source: true, answer: true, status: true, feedback: true },
      },
    },
  });
  assert(e, "Exercise not found or enrollment required.", 404);
  assert(language(e.language), "This exercise language has not been registered.", 409);
  return e;
}
