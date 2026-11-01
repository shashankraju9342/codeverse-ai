import "dotenv/config";
import { db } from "../server/db";
import { moduleQuality } from "../server/course-quality";
try {
  const courses = await db.course.findMany({
    orderBy: { slug: "asc" },
    select: { slug: true, published: true, curriculumState: true },
  });
  const modules = await Promise.all(
    ["python-values", "java-values"].map((id) => moduleQuality(id)),
  );
  if (modules.some((m) => m.issues.length))
    throw new Error("Published batch failed structural quality checks.");
  const lessons = await db.lesson.findMany({
    select: { content: true, moduleId: true, type: true, status: true },
  });
  const exercises = await db.courseExercise.groupBy({
    by: ["evaluationMode"],
    _count: { _all: true },
  });
  console.log(
    JSON.stringify(
      {
        courses,
        publishedCourses: courses.filter((c) => c.published).length,
        draftCourses: courses.filter((c) => !c.published).length,
        completeBeginnerToAdvancedCourses: courses.filter((c) => c.curriculumState === "COMPLETE")
          .length,
        substantiveNewArticles: lessons.filter(
          (l) => ["python-values", "java-values"].includes(l.moduleId) && l.type === "ARTICLE",
        ).length,
        legacyIntroductoryArticles: lessons.filter(
          (l) => !["python-values", "java-values"].includes(l.moduleId) && l.type === "ARTICLE",
        ).length,
        emptyOrPlaceholderLessonBodies: lessons.filter((l) => l.content.trim().length < 20).length,
        quizzes: await db.quiz.count(),
        newQuizzes: modules.flatMap((m) => m.module.lessons).filter((l) => l.quiz).length,
        newQuizQuestions: modules
          .flatMap((m) => m.module.lessons)
          .reduce((n, l) => n + (l.quiz?.questions.length ?? 0), 0),
        exercises,
        newCourseProjects: await db.project.count({ where: { moduleId: { not: null } } }),
        totalProjects: await db.project.count(),
      },
      null,
      2,
    ),
  );
} finally {
  await db.$disconnect();
}
