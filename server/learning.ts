import { db } from "./db";
import { assert } from "./errors";
import { transaction, grantXP, award, type Tx } from "./transactions";
import { XP } from "@/lib/learning";
import { courseRequirements } from "./course-progress";
import { evaluateQuestion, type CourseAnswer } from "@/lib/course-assessment";
import { assertInteractiveMastery } from "./interactive-learning";
import { assertVideoRequirements } from "./video-learning";
export async function enroll(userId: string, courseId: string) {
  const course = await db.course.findFirst({ where: { id: courseId, published: true } });
  assert(course, "Course not found", 404);
  assert(!course.premium, "Premium enrollment is not enabled yet.");
  return transaction(async (tx) => {
    const e = await tx.enrollment.upsert({
      where: { userId_courseId: { userId, courseId } },
      create: { userId, courseId },
      update: {},
    });
    return e;
  });
}
async function finishLesson(tx: Tx, userId: string, lessonId: string) {
  const lesson = await tx.lesson.findUnique({
    where: { id: lessonId },
    include: { module: { include: { course: true } } },
  });
  assert(
    lesson && lesson.status === "PUBLISHED" && lesson.module.status === "PUBLISHED",
    "Lesson not found",
    404,
  );
  const courseId = lesson.module.courseId;
  assert(
    await tx.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } }),
    "Enroll in this course first.",
    403,
  );
  await assertInteractiveMastery(tx, userId, lessonId, lesson.interactive);
  await assertVideoRequirements(tx, userId, lessonId);
  const required = await tx.courseExercise.findMany({
    where: { lessonId, required: true },
    include: { submissions: { where: { userId, status: "PASSED" } } },
  });
  assert(
    required.every((e) => e.submissions.length),
    "Pass the required exercises before completing this lesson.",
  );
  await tx.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    create: { userId, lessonId },
    update: {},
  });
  await tx.enrollment.update({
    where: { userId_courseId: { userId, courseId } },
    data: { lastLessonId: lessonId, lastActivityAt: new Date() },
  });
  await grantXP(tx, userId, "LESSON", lessonId, XP.LESSON);
  await award(tx, userId, "first-step");
  const total = await tx.lesson.count({ where: { module: { courseId } } });
  const done = await tx.lessonProgress.count({
    where: { userId, lesson: { module: { courseId } } },
  });
  await awardCourseCompletion(tx, userId, courseId);
  return { completed: done, total, xp: XP.LESSON };
}
export async function awardCourseCompletion(tx: Tx, userId: string, courseId: string) {
  const requirements = await courseRequirements(userId, courseId, tx);
  const unpublished = await tx.module.count({
    where: {
      courseId,
      OR: [
        { status: { not: "PUBLISHED" } },
        { lessons: { some: { status: { not: "PUBLISHED" } } } },
      ],
    },
  });
  if (requirements.eligible && !unpublished) {
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    await tx.enrollment.update({
      where: { userId_courseId: { userId, courseId } },
      data: { completedAt: new Date() },
    });
    await tx.certificate.upsert({
      where: { userId_courseId: { userId, courseId } },
      create: {
        userId,
        courseId,
        studentName: user.name,
        curriculumVersion: requirements.curriculumVersion,
      },
      update: {},
    });
    await grantXP(tx, userId, "COURSE", courseId, XP.COURSE);
    await award(tx, userId, "course-finisher");
  }
}
export async function completeLesson(userId: string, lessonId: string) {
  const lesson = await db.lesson.findUnique({ where: { id: lessonId }, include: { quiz: true } });
  assert(lesson, "Lesson not found", 404);
  if (lesson.quiz)
    assert(
      await db.quizAttempt.findFirst({
        where: { userId, quizId: lesson.quiz.id, percent: { gte: lesson.quiz.passPercent } },
      }),
      "Pass the quiz to complete this lesson.",
    );
  return transaction((tx) => finishLesson(tx, userId, lessonId));
}
export async function submitQuiz(userId: string, quizId: string, answers: CourseAnswer[]) {
  return transaction(async (tx) => {
    const quiz = await tx.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: { orderBy: { position: "asc" } },
        lesson: { include: { module: true } },
      },
    });
    assert(
      quiz && quiz.lesson.status === "PUBLISHED" && quiz.lesson.module.status === "PUBLISHED",
      "Quiz not found",
      404,
    );
    assert(
      await tx.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId: quiz.lesson.module.courseId } },
      }),
      "Enroll first",
      403,
    );
    assert(quiz.questions.length > 0, "This quiz has no questions yet.");
    assert(answers.length === quiz.questions.length, "Answer every question with a valid option.");
    let results: boolean[];
    try {
      results = quiz.questions.map((q, i) => evaluateQuestion(q, answers[i]));
    } catch (error) {
      assert(false, error instanceof Error ? error.message : "Invalid quiz answers");
    }
    const totalMarks = quiz.questions.reduce((sum, q) => sum + q.marks, 0);
    assert(totalMarks > 0, "This quiz has no available marks.");
    const percent =
      (100 * quiz.questions.reduce((sum, q, i) => sum + (results[i] ? q.marks : 0), 0)) /
      totalMarks;
    await tx.quizAttempt.create({ data: { userId, quizId, answers, percent } });
    if (percent >= quiz.passPercent) {
      await grantXP(tx, userId, "QUIZ", quizId, XP.QUIZ);
      await finishLesson(tx, userId, quiz.lessonId);
    }
    if (percent === 100) {
      await grantXP(tx, userId, "PERFECT", quizId, XP.PERFECT);
      await award(tx, userId, "perfect-score");
    }
    return {
      percent,
      passed: percent >= quiz.passPercent,
      questions: quiz.questions.map((q, i) => ({
        correct: q.correct,
        accepted: results[i],
        answerKey: q.answerKey,
        explanation: q.explanation,
      })),
    };
  });
}
