import { z } from "zod";
import { db } from "@/server/db";
import { assert } from "@/server/errors";
import { enroll, completeLesson, submitQuiz } from "@/server/learning";
import { submitExercise, exerciseSolution } from "@/server/course-exercises";

const id = z.string().min(1).max(120);

export async function handleLearningAction(
  userId: string,
  action: string,
  body: unknown,
): Promise<unknown> {
  switch (action) {
    case "enroll": {
      const b = z.object({ courseId: id }).parse(body);
      return enroll(userId, b.courseId);
    }

    case "save-course": {
      const b = z.object({ courseId: id, saved: z.boolean() }).parse(body);
      assert(
        await db.enrollment.findUnique({
          where: { userId_courseId: { userId, courseId: b.courseId } },
        }),
        "Enroll in this free course before saving it.",
      );
      return db.enrollment.update({
        where: { userId_courseId: { userId, courseId: b.courseId } },
        data: { saved: b.saved },
      });
    }

    case "complete-lesson": {
      const b = z.object({ lessonId: id }).parse(body);
      return completeLesson(userId, b.lessonId);
    }

    case "quiz": {
      const b = z
        .object({
          quizId: id,
          answers: z
            .array(
              z.union([
                z.number().finite(),
                z.string().max(2000),
                z.array(z.number().int().min(0).max(20)).max(20),
              ]),
            )
            .max(100),
        })
        .parse(body);
      return submitQuiz(userId, b.quizId, b.answers);
    }

    case "exercise": {
      const b = z
        .object({
          exerciseId: id,
          source: z.string().max(30000),
          answer: z.string().max(2000),
          submit: z.boolean(),
          requestId: z.uuid(),
        })
        .strict()
        .parse(body);
      return submitExercise(
        userId,
        b.exerciseId,
        b.source,
        b.answer,
        b.submit,
        b.requestId,
      );
    }

    case "exercise-solution": {
      const exerciseId = id.parse((body as { exerciseId?: unknown })?.exerciseId);
      return exerciseSolution(userId, exerciseId);
    }

    case "lesson-visit": {
      const lessonId = id.parse((body as { lessonId?: unknown })?.lessonId);
      const lesson = await db.lesson.findFirst({
        where: { id: lessonId, status: "PUBLISHED", module: { status: "PUBLISHED" } },
        include: { module: true },
      });
      assert(lesson, "Lesson not found", 404);
      const saved = await db.enrollment.updateMany({
        where: { userId, courseId: lesson.module.courseId },
        data: { lastLessonId: lessonId, lastActivityAt: new Date() },
      });
      assert(saved.count > 0, "Enroll first", 403);
      return { saved: true };
    }

    default:
      return null;
  }
}

