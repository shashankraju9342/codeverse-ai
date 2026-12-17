import { db } from "./db";
import { assert } from "./errors";
import { transaction } from "./transactions";
import { normalizeExerciseResponse } from "@/lib/course-assessment";
export async function submitExercise(
  userId: string,
  exerciseId: string,
  source: string,
  answer: string,
  submit: boolean,
  requestId: string,
) {
  return transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
    const exercise = await tx.courseExercise.findUnique({
      where: { id: exerciseId },
      include: { lesson: { include: { module: { include: { course: true } } } } },
    });
    assert(
      exercise &&
        exercise.lesson.status === "PUBLISHED" &&
        exercise.lesson.module.status === "PUBLISHED" &&
        exercise.lesson.module.course.published,
      "Exercise not found",
      404,
    );
    assert(
      await tx.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId: exercise.lesson.module.courseId } },
      }),
      "Enroll first",
      403,
    );
    assert(exercise.evaluationMode !== "INTERACTIVE", "Use the interactive assessment endpoint.", 403);
    const previous = await tx.exerciseSubmission.findUnique({
      where: { userId_requestId: { userId, requestId } },
    });
    if (previous) {
      assert(
        previous.exerciseId === exerciseId &&
          previous.source === source &&
          previous.answer === answer &&
          (previous.status !== "DRAFT") === submit,
        "Submission identifier conflict",
        409,
      );
      return previous;
    }
    assert(
      !submit ||
        (exercise.evaluationMode === "REVIEW"
          ? source.trim().length >= 10
          : answer.trim().length > 0),
      "Provide your solution before submitting.",
    );
    const correct = exercise.acceptedAnswers.some(
      (a) =>
        normalizeExerciseResponse(exercise.kind, a) ===
        normalizeExerciseResponse(exercise.kind, answer),
    );
    const status = !submit
      ? "DRAFT"
      : exercise.evaluationMode === "REVIEW"
        ? "PENDING_REVIEW"
        : correct
          ? "PASSED"
          : "FAILED";
    const feedback = !submit
      ? "Draft saved; not assessed."
      : status === "PENDING_REVIEW"
        ? "Saved for human review. Code was not executed."
        : correct
          ? "Correct response. Explain the reasoning before moving on."
          : "Not correct yet. Use a hint and trace the example again.";
    const saved = await tx.exerciseSubmission.create({
      data: { userId, exerciseId, requestId, source, answer, status, feedback },
    });
    await tx.enrollment.update({
      where: { userId_courseId: { userId, courseId: exercise.lesson.module.courseId } },
      data: { lastActivityAt: new Date(), lastLessonId: exercise.lessonId },
    });
    return saved;
  });
}
export async function exerciseSolution(userId: string, exerciseId: string) {
  const exercise = await db.courseExercise.findUnique({
    where: { id: exerciseId },
    include: { lesson: { include: { module: { include: { course: true } } } } },
  });
  assert(
    exercise &&
      exercise.lesson.status === "PUBLISHED" &&
      exercise.lesson.module.status === "PUBLISHED" &&
      exercise.lesson.module.course.published,
    "Exercise not found",
    404,
  );
  assert(
    await db.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: exercise.lesson.module.courseId } },
    }),
    "Enroll first",
    403,
  );
  assert(
    await db.exerciseSubmission.findFirst({ where: { userId, exerciseId, status: "PASSED" } }),
    "Pass this exercise before opening its reference solution.",
    403,
  );
  assert(exercise.evaluationMode !== "INTERACTIVE", "Interactive solutions are not disclosed.", 403);
  return { explanation: exercise.explanation, referenceSolution: exercise.referenceSolution };
}
