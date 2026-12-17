import { db } from "./db";
import { assert } from "./errors";
import { transaction, type Tx } from "./transactions";
export async function moduleQuality(moduleId: string, client: Tx = db) {
  const currentModule = await client.module.findUniqueOrThrow({
    where: { id: moduleId },
    include: {
      projects: true,
      lessons: {
        include: { exercises: { where: { evaluationMode: { not: "INTERACTIVE" } } }, quiz: { include: { questions: true } } },
        orderBy: { position: "asc" },
      },
    },
  });
  const issues: string[] = [];
  if (
    currentModule.objectives.length < 2 ||
    !currentModule.prerequisites.length ||
    currentModule.completionCriteria.length < 30
  )
    issues.push("Add objectives, prerequisites and measurable completion criteria.");
  if (currentModule.lessons.filter((l) => l.type === "ARTICLE").length < 2)
    issues.push("A module needs multiple substantive lessons.");
  const paragraphs = new Set<string>();
  for (const lesson of currentModule.lessons) {
    if (lesson.type !== "QUIZ") {
      if (lesson.objectives.length < 2 || lesson.content.length < 1200)
        issues.push(`${lesson.title}: explanations/objectives are incomplete.`);
      for (const heading of [
        "## Concept",
        "## Worked example",
        "## Common mistakes",
        "## Practice",
        "## Takeaways",
      ])
        if (!lesson.content.includes(heading)) issues.push(`${lesson.title}: missing ${heading}.`);
      if (!lesson.exercises.length) issues.push(`${lesson.title}: add an active exercise.`);
      for (const paragraph of lesson.content
        .split(/\n\n/)
        .filter((p) => p.length > 180 && !p.includes("```"))) {
        if (paragraphs.has(paragraph.trim()))
          issues.push(`${lesson.title}: duplicated explanatory paragraph.`);
        paragraphs.add(paragraph.trim());
      }
    }
    const resources = lesson.resources as { title: string; url: string }[];
    if (
      !Array.isArray(resources) ||
      !resources.length ||
      resources.some((r) => !r.title || !/^https:\/\//.test(r.url))
    )
      issues.push(`${lesson.title}: add attributed HTTPS resources.`);
    for (const exercise of lesson.exercises)
      if (
        !exercise.statement ||
        !exercise.explanation ||
        !exercise.referenceSolution ||
        !exercise.hints.length ||
        (exercise.evaluationMode === "EXACT" && !exercise.acceptedAnswers.length)
      )
        issues.push(`${exercise.title}: incomplete exercise.`);
  }
  const quizzes = currentModule.lessons.flatMap((l) => (l.quiz ? [l.quiz] : []));
  if (
    !quizzes.length ||
    quizzes.some(
      (q) =>
        q.questions.length < 5 ||
        q.questions.some((x) => x.explanation.length < 20 || x.marks <= 0),
    )
  )
    issues.push("Add a module assessment with at least five explained questions.");
  if (
    !currentModule.projects.length ||
    currentModule.projects.some(
      (p) =>
        p.milestones.length < 3 || p.rubric.length < 3 || Object.keys(p.brief as object).length < 8,
    )
  )
    issues.push("Add a complete project brief, milestones and evaluation rubric.");
  return { module: currentModule, issues };
}
export async function changeModuleStatus(
  userId: string,
  moduleId: string,
  status: "DRAFT" | "REVIEW" | "PUBLISHED" | "NEEDS_REVISION",
) {
  return transaction(async (tx) => {
    // Serializes with content editors so validation cannot publish an intervening edit.
    await tx.$queryRaw`SELECT id FROM "Module" WHERE id=${moduleId} FOR UPDATE`;
    const { module, issues } = await moduleQuality(moduleId, tx);
    if (status === "PUBLISHED") {
      assert(module.status === "REVIEW", "Send this module for review before publishing.");
      assert(!issues.length, issues.join(" "));
    }
    await tx.lesson.updateMany({ where: { moduleId }, data: { status } });
    const result = await tx.module.update({ where: { id: moduleId }, data: { status } });
    await tx.auditLog.create({
      data: { userId, action: status, entity: "Module", entityId: moduleId },
    });
    return result;
  });
}
