import { z } from "zod";
import { db } from "@/server/db";
import { assert } from "@/server/errors";
import { practiceAnswer, startTest, saveTest, submitTest } from "@/server/gate";
import { answerSchema } from "@/server/validation";

const id = z.string().min(1).max(120);

export async function handleGateAction(
  userId: string,
  action: string,
  body: unknown,
): Promise<unknown> {
  switch (action) {
    case "gate-answer": {
      const b = z
        .object({
          questionId: id,
          answer: answerSchema,
          timeSeconds: z.number().int().min(0).max(10800),
          requestId: z.uuid(),
        })
        .parse(body);
      return practiceAnswer(userId, b.questionId, b.answer, b.timeSeconds, b.requestId);
    }

    case "test-start": {
      const b = z.object({ testId: id }).parse(body);
      const a = await startTest(userId, b.testId);
      return { id: a.id };
    }

    case "test-save": {
      const b = z
        .object({
          id,
          answers: z.record(
            id,
            z.object({ answer: answerSchema, timeSeconds: z.number().int().min(0).max(10800) }),
          ),
          reviewIds: z.array(id).max(200),
          version: z.number().int().nonnegative(),
          visitedIds: z.array(id).max(200),
        })
        .parse(body);
      const a = await saveTest(userId, b.id, b.answers, b.reviewIds, b.version, b.visitedIds);
      return { savedAt: new Date(), id: a.id, version: a.version, serverNow: Date.now() };
    }

    case "test-submit": {
      const b = z.object({ id }).parse(body);
      const a = await submitTest(userId, b.id);
      return { id: a.id };
    }

    case "bookmark": {
      const b = z
        .object({ questionId: id, saved: z.boolean(), note: z.string().max(3000).optional() })
        .parse(body);
      assert(
        await db.gateQuestion.findFirst({ where: { id: b.questionId, status: "VERIFIED" } }),
        "Question unavailable",
        404,
      );
      return b.saved
        ? db.gateBookmark.upsert({
            where: { userId_questionId: { userId, questionId: b.questionId } },
            create: { userId, questionId: b.questionId, note: b.note },
            update: { note: b.note },
          })
        : db.gateBookmark.deleteMany({
            where: { userId, questionId: b.questionId },
          });
    }

    case "mistake": {
      const b = z.object({ id, understood: z.boolean(), note: z.string().max(3000) }).parse(body);
      const updated = await db.gateMistake.updateMany({
        where: { id: b.id, userId },
        data: { understood: b.understood, note: b.note },
      });
      assert(updated.count > 0, "Mistake not found", 404);
      return updated;
    }

    case "report": {
      const b = z.object({ questionId: id, reason: z.string().min(10).max(3000) }).parse(body);
      return db.questionReport.create({ data: { ...b, userId } });
    }

    case "study-plan": {
      const b = z
        .object({
          examDate: z.iso.date(),
          dailyMinutes: z.coerce.number().int().min(15).max(480),
          targetScore: z.coerce.number().int().min(1).max(100),
        })
        .parse(body);
      assert(new Date(b.examDate) > new Date(), "Choose a future target date.");
      const topics = await db.gateTopic.findMany({
        include: { mastery: { where: { userId } } },
      });
      topics.sort((a, b) => (a.mastery[0]?.mastery ?? 0) - (b.mastery[0]?.mastery ?? 0));
      const days = Math.min(
        30,
        Math.ceil((new Date(b.examDate).getTime() - Date.now()) / 86400000),
      );
      return db.gateStudyPlan.create({
        data: {
          userId,
          examDate: new Date(b.examDate),
          dailyMinutes: b.dailyMinutes,
          targetScore: b.targetScore,
          tasks: {
            create: Array.from({ length: days }, (_, i) => ({
              title:
                i % 7 === 6
                  ? "Take a mixed test and review mistakes"
                  : `${i % 3 === 2 ? "Revise" : "Learn and practice"}: ${topics[i % topics.length].name}`,
              dueAt: new Date(Date.now() + i * 86400000),
              minutes: b.dailyMinutes,
            })),
          },
        },
      });
    }

    case "study-task": {
      const b = z.object({ id, complete: z.boolean() }).parse(body);
      return db.gateStudyTask.updateMany({
        where: { id: b.id, plan: { userId } },
        data: { completedAt: b.complete ? new Date() : null },
      });
    }

    default:
      return null;
  }
}

