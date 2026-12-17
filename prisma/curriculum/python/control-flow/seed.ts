import { readFile } from "node:fs/promises";
import { db } from "../../../../server/db";
import { moduleQuality } from "../../../../server/course-quality";
import {
  pythonFlowArticles,
  pythonFlowExercises,
  pythonFlowModuleId,
  pythonFlowOutcomes,
  pythonFlowProject,
  pythonFlowQuestions,
  pythonFlowRoadmap,
  pythonFlowTitle,
} from "./activities";

/** Append one immutable batch, atomically. Reruns preserve editor and learner state. */
export async function seedPythonControlFlowModule() {
  const articles = await Promise.all(
    pythonFlowArticles.map(async (article) => ({
      ...article,
      content: await readFile(new URL(`./${article.file}.md`, import.meta.url), "utf8"),
    })),
  );
  const guide = await readFile(new URL("./project-guide.md", import.meta.url), "utf8");
  const [referenceCode, referenceTests] = await Promise.all([
    readFile(new URL("./reference/booking.py", import.meta.url), "utf8"),
    readFile(new URL("./reference/test_booking.py", import.meta.url), "utf8"),
  ]);
  return db.$transaction(
    async (tx) => {
      const target = await tx.course.findUniqueOrThrow({ where: { slug: "python-foundations" } });
      await tx.$queryRaw`SELECT id FROM "Course" WHERE id=${target.id} FOR UPDATE`;
      const course = await tx.course.findUniqueOrThrow({ where: { id: target.id } });
      const existing = await tx.module.findUnique({ where: { id: pythonFlowModuleId } });
      if (existing) {
        if (existing.courseId !== course.id)
          throw new Error("Python module ID belongs to another course.");
        return { created: false, moduleId: existing.id };
      }
      const prerequisite = await tx.module.findFirst({
        where: { id: "python-values", courseId: course.id, status: "PUBLISHED" },
      });
      if (!course.published || course.curriculumState !== "PARTIAL" || !prerequisite)
        throw new Error(
          "Install the published Python values/receipt batch and PARTIAL roadmap first.",
        );
      const last = await tx.module.aggregate({
        where: { courseId: course.id },
        _max: { position: true },
      });
      await tx.module.create({
        data: {
          id: pythonFlowModuleId,
          courseId: course.id,
          title: pythonFlowTitle,
          position: (last._max.position ?? -1) + 1,
          stage: "BEGINNER",
          status: "REVIEW",
          objectives: pythonFlowOutcomes,
          prerequisites: [
            "Complete Variables, Data Types, and Operators and the Workshop booking receipt project",
            "Use a local Python 3.10+ interpreter and text editor",
          ],
          completionCriteria:
            "Complete all four lessons and twelve required exercises (four need independent human review), pass the module quiz at 75% or above, and receive project approval against the published rubric. Local execution alone does not earn credit.",
        },
      });
      const resources = [
        {
          title: "Python control flow and functions",
          url: "https://docs.python.org/3/tutorial/controlflow.html",
        },
        { title: "Python unittest", url: "https://docs.python.org/3/library/unittest.html" },
        {
          title: "pytest getting started (local optional runner)",
          url: "https://docs.pytest.org/en/stable/getting-started.html",
        },
      ];
      for (const [position, article] of articles.entries()) {
        const id = `${pythonFlowModuleId}-${article.file}`;
        await tx.lesson.create({
          data: {
            id,
            moduleId: pythonFlowModuleId,
            title: article.title,
            position,
            content: article.content,
            objectives: article.objectives,
            durationMinutes: 45,
            status: "REVIEW",
            resources,
            exercises: {
              create: pythonFlowExercises[article.file].map((exercise, index) => ({
                ...exercise,
                referenceSolution:
                  index === 2 && ["design", "testing"].includes(article.file)
                    ? `${exercise.referenceSolution}\n\n${article.file === "design" ? referenceCode : referenceTests}`
                    : exercise.referenceSolution,
                id: `${id}-exercise-${index + 1}`,
                position: index,
                language: "python",
                difficulty: "Medium",
              })),
            },
          },
        });
      }
      const assessmentId = `${pythonFlowModuleId}-assessment`;
      await tx.lesson.create({
        data: {
          id: assessmentId,
          moduleId: pythonFlowModuleId,
          title: "Control Flow, Functions, and Testing Assessment",
          position: articles.length,
          type: "QUIZ",
          status: "REVIEW",
          durationMinutes: 25,
          resources,
          objectives: [
            "Trace new booking inputs independently",
            "Identify contract, state and testing defects",
          ],
          content:
            "Answer independently. Twelve equally weighted questions cover tracing, output prediction, contracts, debugging and boundary tests. No negative or partial marking; pass at 75% (9 of 12). Review explanations and retry as needed. Python testing evidence is assessed separately through human-reviewed exercises and the CLI project.",
          quiz: {
            create: {
              id: assessmentId,
              passPercent: 75,
              questions: {
                create: pythonFlowQuestions.map((q, position) => ({
                  ...q,
                  position,
                  id: `${assessmentId}-q-${position + 1}`,
                })),
              },
            },
          },
        },
      });
      await tx.project.create({
        data: {
          ...pythonFlowProject,
          moduleId: pythonFlowModuleId,
          brief: { ...pythonFlowProject.brief, guide },
        },
      });
      const quality = await moduleQuality(pythonFlowModuleId, tx);
      if (quality.issues.length) throw new Error(quality.issues.join("\n"));
      await tx.lesson.updateMany({
        where: { moduleId: pythonFlowModuleId },
        data: { status: "PUBLISHED" },
      });
      await tx.module.update({ where: { id: pythonFlowModuleId }, data: { status: "PUBLISHED" } });
      const roadmap = Array.isArray(course.roadmap) ? course.roadmap : [];
      // Retain existing stage goals and unrelated entries. Replace the legacy placeholders
      // for this module and its immediate successor; append the requested future sequence.
      const nextRoadmap = roadmap.map((entry) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) return entry;
        const modules = (Array.isArray(entry.modules) ? entry.modules : []).filter(
          (name) =>
            name !== "Control flow, functions and tests" &&
            name !== "Files, exceptions and modules",
        );
        const additions =
          entry.stage === "BEGINNER"
            ? [pythonFlowTitle, pythonFlowRoadmap[0]]
            : entry.stage === "INTERMEDIATE"
              ? [pythonFlowRoadmap[1]]
              : entry.stage === "ADVANCED"
                ? pythonFlowRoadmap.slice(2, 4)
                : entry.stage === "FINAL PROJECT"
                  ? [pythonFlowRoadmap[4]]
                  : [];
        return {
          ...entry,
          modules: [...modules, ...additions.filter((name) => !modules.includes(name))],
        };
      });
      const duration = await tx.lesson.aggregate({
        where: { module: { courseId: course.id, status: "PUBLISHED" }, status: "PUBLISHED" },
        _sum: { durationMinutes: true },
      });
      await tx.course.update({
        where: { id: course.id },
        data: {
          curriculumVersion: course.curriculumVersion + 1,
          roadmap: nextRoadmap,
          durationMinutes: duration._sum.durationMinutes ?? 0,
        },
      });
      return { created: true, moduleId: pythonFlowModuleId };
    },
    { timeout: 30000 },
  );
}
