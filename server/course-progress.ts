import { db } from "./db";
import type { Tx } from "./transactions";
export async function courseRequirements(userId: string, courseId: string, client: Tx = db) {
  const course = await client.course.findUniqueOrThrow({
    where: { id: courseId },
    include: {
      modules: {
        where: { status: "PUBLISHED" },
        orderBy: { position: "asc" },
        include: {
          projects: { include: { submissions: { where: { userId, approved: true } } } },
          lessons: {
            where: { status: "PUBLISHED" },
            orderBy: { position: "asc" },
            include: {
              progress: { where: { userId } },
              quiz: {
                include: { attempts: { where: { userId }, orderBy: { createdAt: "desc" } } },
              },
              exercises: {
                where: { required: true },
                include: { submissions: { where: { userId, status: "PASSED" } } },
              },
              video: {
                include: {
                  videoAsset: {
                    select: { title: true, provider: true, durationSeconds: true },
                  },
                  progress: {
                    where: { userId },
                    select: { percent: true, completedAt: true },
                  },
                  checkpoints: {
                    where: { archived: false },
                    select: {
                      id: true,
                      required: true,
                      attempts: {
                        where: { userId, correct: true },
                        select: { id: true },
                        take: 1,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  const modules = course.modules.map((m) => {
    const lessonsDone = m.lessons.filter(
      (l) =>
        l.progress.length &&
        (!l.quiz || l.quiz.attempts.some((a) => a.percent >= l.quiz!.passPercent)),
    ).length;
    const exercises = m.lessons.flatMap((l) => l.exercises);
    const exercisesDone = exercises.filter((e) => e.submissions.length).length;
    const projectsDone = m.projects.filter((p) => p.submissions.length).length;
    const videos = m.lessons.filter((l) => l.video).length;
    const videosDone = m.lessons.filter((l) => l.video?.progress[0]?.completedAt).length;
    const total = m.lessons.length + exercises.length + m.projects.length;
    const done = lessonsDone + exercisesDone + projectsDone;
    return {
      id: m.id,
      title: m.title,
      stage: m.stage,
      lessons: m.lessons.length,
      lessonsDone,
      exercises: exercises.length,
      exercisesDone,
      videos,
      videosDone,
      projects: m.projects.length,
      projectsDone,
      completed: total > 0 && total === done,
      total,
      done,
    };
  });
  const lessons = course.modules.flatMap((m) => m.lessons);
  const enrollment = await client.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
  const last = lessons.find((l) => l.id === enrollment?.lastLessonId && !l.progress.length);
  const resumeLessonId =
    (last ?? lessons.find((l) => !l.progress.length) ?? lessons.at(-1))?.id ?? null;
  const total = modules.reduce((s, m) => s + m.total, 0),
    done = modules.reduce((s, m) => s + m.done, 0);
  const ready = course.curriculumState === "COMPLETE" || course.curriculumState === "FOUNDATION";
  return {
    courseId,
    curriculumState: course.curriculumState,
    curriculumVersion: course.curriculumVersion,
    modules,
    completedModules: modules.filter((m) => m.completed).length,
    total,
    done,
    percent: total ? Math.round((done / total) * 100) : 0,
    eligible: ready && total > 0 && done === total,
    resumeLessonId,
    lastActivityAt: enrollment?.lastActivityAt ?? null,
  };
}

export async function learningRecommendations(userId: string, courseId: string) {
  const attempts = await db.exerciseSubmission.findMany({
    where: {
      userId,
      status: { in: ["FAILED", "PASSED", "REVISION"] },
      exercise: { evaluationMode: { not: "INTERACTIVE" }, lesson: { module: { courseId, status: "PUBLISHED" }, status: "PUBLISHED" } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: { exercise: { include: { lesson: { select: { id: true, title: true } } } } },
  });
  const seen = new Set<string>();
  return attempts
    .filter((a) => {
      if (seen.has(a.exerciseId)) return false;
      seen.add(a.exerciseId);
      return a.status !== "PASSED";
    })
    .slice(0, 5)
    .map((a) => ({
      exerciseId: a.exerciseId,
      lessonId: a.exercise.lessonId,
      topic: a.exercise.topic,
      title: a.exercise.lesson.title,
      reason:
        "Your latest checked exercise needs revision. Revisit the worked example, then retry.",
    }));
}
