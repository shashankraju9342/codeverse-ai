import { readFile } from "node:fs/promises";
import { db } from "../../../server/db";
import { moduleQuality } from "../../../server/course-quality";
import {
  dsaArticles,
  dsaExercises,
  dsaModuleId,
  dsaOutcomes,
  dsaProject,
  dsaQuizzes,
  dsaTitle,
} from "./activities";

/** Immutable additive batch: a failure rolls back every row; a rerun never edits published work. */
export async function seedDsaModule() {
  const articles = await Promise.all(
    dsaArticles.map(async (article) => ({
      ...article,
      content: await readFile(new URL(`./${article.file}.md`, import.meta.url), "utf8"),
    })),
  );
  return db.$transaction(
    async (tx) => {
      // Serialize first installation and refuse to guess an ID from a slug.
      const course = await tx.course.findUniqueOrThrow({ where: { slug: "data-structures" } });
      await tx.$queryRaw`SELECT id FROM "Course" WHERE id=${course.id} FOR UPDATE`;
      const existing = await tx.module.findUnique({ where: { id: dsaModuleId } });
      if (existing) {
        if (existing.courseId !== course.id)
          throw new Error("DSA module ID belongs to another course.");
        return { created: false, moduleId: existing.id };
      }
      if (!course.published || course.curriculumState !== "PARTIAL")
        throw new Error(
          "Install the base course roadmap first; this batch requires published, PARTIAL DSA.",
        );
      const last = await tx.module.aggregate({
        where: { courseId: course.id },
        _max: { position: true },
      });
      await tx.module.create({
        data: {
          id: dsaModuleId,
          courseId: course.id,
          title: dsaTitle,
          position: (last._max.position ?? -1) + 1,
          stage: "BEGINNER",
          status: "REVIEW",
          objectives: dsaOutcomes,
          prerequisites: [
            "Complete the DSA Foundations module: complexity, stacks/queues/invariants, and binary-search introduction",
            "Read JavaScript functions, loops, array indices and strict equality; the first lesson includes a syntax refresher",
          ],
          completionCriteria:
            "Complete all four lessons and required response/review exercises, pass both quizzes at 75% or above, and receive project approval with the published rubric. Running code alone does not count as approval.",
        },
      });
      const resources = [
        {
          title: "MDN JavaScript Array reference",
          url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array",
        },
        {
          title: "MDN Number.isFinite reference",
          url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isFinite",
        },
      ];
      for (const article of articles) {
        const lessonId = `${dsaModuleId}-${article.file}`;
        await tx.lesson.create({
          data: {
            id: lessonId,
            moduleId: dsaModuleId,
            title: article.title,
            position: article.position,
            content: article.content,
            objectives: article.objectives,
            durationMinutes: 35,
            status: "REVIEW",
            resources,
            exercises: {
              create: dsaExercises[article.file].map((exercise, position) => ({
                ...exercise,
                id: `${lessonId}-exercise-${position + 1}`,
                position,
                language: "javascript",
                difficulty: "Medium",
              })),
            },
          },
        });
      }
      for (const quiz of dsaQuizzes) {
        const id = `${dsaModuleId}-${quiz.id}`;
        await tx.lesson.create({
          data: {
            id,
            moduleId: dsaModuleId,
            title: quiz.title,
            position: quiz.position,
            type: "QUIZ",
            status: "REVIEW",
            durationMinutes: 20,
            resources,
            objectives: [
              "Apply concepts on new inputs",
              "Explain and correct errors after feedback",
            ],
            content:
              "Answer independently, then read the explanatory feedback. Questions have equal weight, with no negative or partial marking. Score at least 75% to pass; retries are allowed. Short answers use the requested format, not essay grading.",
            quiz: {
              create: {
                id,
                passPercent: 75,
                questions: {
                  create: quiz.questions.map((q, position) => ({
                    ...q,
                    answerKey: q.answerKey ?? undefined,
                    position,
                    id: `${id}-q-${position + 1}`,
                  })),
                },
              },
            },
          },
        });
      }
      await tx.project.create({ data: { ...dsaProject, moduleId: dsaModuleId } });
      const quality = await moduleQuality(dsaModuleId, tx);
      if (quality.issues.length) throw new Error(quality.issues.join("\n"));
      // Same first-publication convention as seed-courses; all later edits use admin review.
      await tx.lesson.updateMany({
        where: { moduleId: dsaModuleId },
        data: { status: "PUBLISHED" },
      });
      await tx.module.update({ where: { id: dsaModuleId }, data: { status: "PUBLISHED" } });
      const current = await tx.course.findUniqueOrThrow({ where: { id: course.id } });
      const roadmap = Array.isArray(current.roadmap) ? current.roadmap : [];
      const nextRoadmap = roadmap.map((entry) => {
        if (
          !entry ||
          typeof entry !== "object" ||
          Array.isArray(entry) ||
          entry.stage !== "BEGINNER"
        )
          return entry;
        const modules = Array.isArray(entry.modules) ? entry.modules : [];
        return { ...entry, modules: modules.includes(dsaTitle) ? modules : [dsaTitle, ...modules] };
      });
      const duration = await tx.lesson.aggregate({
        where: {
          module: { courseId: course.id, status: "PUBLISHED" },
          status: "PUBLISHED",
        },
        _sum: { durationMinutes: true },
      });
      await tx.course.update({
        where: { id: course.id },
        data: {
          curriculumVersion: Math.max(3, current.curriculumVersion + 1),
          roadmap: nextRoadmap,
          durationMinutes: duration._sum.durationMinutes ?? 0,
        },
      });
      return { created: true, moduleId: dsaModuleId };
    },
    { timeout: 30000 },
  );
}
