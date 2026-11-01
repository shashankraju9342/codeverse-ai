import { z } from "zod";
import { questionSchema } from "./validation";
import { questionHash } from "./imports";
import { transaction } from "./transactions";
import { assert } from "./errors";
export async function saveQuestion(userId: string, id: string, raw: unknown) {
  const q = questionSchema.parse(raw);
  return transaction(async (tx) => {
    const previous = await tx.gateQuestion.findUnique({ where: { id } });
    assert(previous, "Question not found", 404);
    const topic = await tx.gateTopic.findUnique({
      where: { id: q.topicId },
      include: { subject: true },
    });
    assert(topic, "Choose a valid topic");
    const sourceIdentity =
      q.sourceLabel === "OFFICIAL"
        ? `${topic.subject.branchId}:${q.year}:${q.paperSet}:${q.questionNumber}`
        : null;
    const updated = await tx.gateQuestion.update({
      where: { id },
      data: {
        ...q,
        normalizedHash: questionHash(q.text),
        sourceIdentity,
        status: "REVIEW",
        reviewerId: null,
        reviewedAt: null,
      },
    });
    await tx.auditLog.create({
      data: { userId, action: "EDIT_REQUIRES_REVIEW", entity: "GateQuestion", entityId: id },
    });
    return updated;
  });
}
const quizSchema = z.object({
  lessonId: z.string().min(1),
  passPercent: z.number().int().min(1).max(100),
  questions: z
    .array(
      z
        .object({
          prompt: z.string().min(5).max(5000),
          options: z.array(z.string().min(1).max(2000)).max(8),
          correct: z.number().int().min(0),
          explanation: z.string().min(10).max(5000),
          kind: z
            .enum(["MCQ", "MSQ", "TRUE_FALSE", "OUTPUT", "DEBUG", "SHORT", "NUMERIC"])
            .default("MCQ"),
          topic: z.string().max(200).default(""),
          difficulty: z.enum(["Easy", "Medium", "Hard"]).default("Easy"),
          marks: z.number().positive().max(100).default(1),
          answerKey: z
            .union([
              z.array(z.string().min(1)).min(1),
              z.array(z.number().int().nonnegative()).min(1),
              z.object({
                value: z.number().finite(),
                tolerance: z.number().finite().nonnegative(),
              }),
            ])
            .optional(),
        })
        .refine((q) => {
          if (q.kind === "MSQ")
            return (
              Array.isArray(q.answerKey) &&
              q.answerKey.length > 0 &&
              new Set<string | number>(q.answerKey).size === q.answerKey.length &&
              q.answerKey.every((n) => typeof n === "number" && n < q.options.length)
            );
          if (q.kind === "NUMERIC")
            return q.options.length === 0 && !!q.answerKey && !Array.isArray(q.answerKey);
          if (!q.options.length)
            return (
              ["OUTPUT", "DEBUG", "SHORT"].includes(q.kind) &&
              Array.isArray(q.answerKey) &&
              q.answerKey.every((a) => typeof a === "string")
            );
          return q.options.length >= 2 && q.correct < q.options.length;
        }, "Provide a valid answer key for this question type"),
    )
    .min(1)
    .max(50),
});
export async function saveQuiz(userId: string, raw: unknown) {
  const data = quizSchema.parse(raw);
  return transaction(async (tx) => {
    const lesson = await tx.lesson.findUnique({
      where: { id: data.lessonId },
      include: { module: { include: { course: true } } },
    });
    assert(lesson, "Lesson not found", 404);
    await tx.$queryRaw`SELECT id FROM "Module" WHERE id=${lesson.moduleId} FOR UPDATE`;
    if (lesson.module.course.curriculumVersion > 1) {
      await tx.module.update({
        where: { id: lesson.moduleId },
        data: { status: "NEEDS_REVISION" },
      });
      await tx.lesson.update({ where: { id: lesson.id }, data: { status: "NEEDS_REVISION" } });
    }
    const quiz = await tx.quiz.upsert({
      where: { lessonId: data.lessonId },
      create: { lessonId: data.lessonId, passPercent: data.passPercent },
      update: { passPercent: data.passPercent },
    });
    await tx.quizQuestion.deleteMany({ where: { quizId: quiz.id } });
    await tx.quizQuestion.createMany({
      data: data.questions.map((q, position) => ({ ...q, position, quizId: quiz.id })),
    });
    await tx.lesson.update({ where: { id: data.lessonId }, data: { type: "QUIZ" } });
    await tx.auditLog.create({
      data: { userId, action: "SAVE_QUIZ", entity: "Quiz", entityId: quiz.id },
    });
    return quiz;
  });
}
