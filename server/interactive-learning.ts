import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "./db";
import { assert } from "./errors";
import { transaction, type Tx } from "./transactions";
import { consumeLimit } from "./rate-limit";
import {
  interactiveSchema,
  publicLesson,
  type LessonState,
  type AssessmentBlock,
  type Evaluation,
} from "@/lib/interactive/schema";
import { gradeInteractive } from "./interactive-grading";
import { executeRemote } from "@/services/execution";
import { canManage } from "@/lib/learning";

export const interactiveRequest = z
  .object({
    lessonId: z.string().min(1).max(120),
    version: z.number().int().positive(),
    blockId: z.string().min(1).max(100),
    action: z.enum(["save", "run", "submit"]),
    source: z.string().max(30000).default(""),
    answer: z.string().max(2000).default(""),
    requestId: z.uuid(),
  })
  .strict();

export async function interactiveAccess(userId: string, lessonId: string, client: Tx = db) {
  const lesson = await client.lesson.findUnique({
    where: { id: lessonId },
    include: { module: { include: { course: true } } },
  });
  assert(lesson?.interactive, "Interactive lesson not found", 404);
  const definition = interactiveSchema.parse(lesson.interactive);
  const user = await client.user.findUniqueOrThrow({ where: { id: userId } });
  const preview =
    definition.status !== "PUBLISHED" ||
    lesson.status !== "PUBLISHED" ||
    lesson.module.status !== "PUBLISHED" ||
    !lesson.module.course.published;
  assert(!preview || canManage(user.role), "Interactive lesson not found", 404);
  assert(
    await client.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: lesson.module.courseId } },
    }),
    "Enroll first",
    403,
  );
  return { lesson, definition, preview };
}

export async function interactiveState(userId: string, lessonId: string): Promise<LessonState> {
  const { definition, preview } = await interactiveAccess(userId, lessonId);
  const blocks = definition.blocks.filter((b): b is AssessmentBlock => "exerciseId" in b);
  const checkpoints = await Promise.all(
    blocks.map(async (block) => {
      const where = { userId, exerciseId: block.exerciseId, contentVersion: definition.version };
      const [latest, attempts, mastered, assessed] = await Promise.all([
        db.exerciseSubmission.findFirst({
          where,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        }),
        db.exerciseSubmission.count({ where: { ...where, status: { not: "DRAFT" } } }),
        db.exerciseSubmission.findFirst({
          where: { ...where, status: "PASSED", evaluation: { path: ["preview"], equals: preview } },
          select: { id: true },
        }),
        db.exerciseSubmission.findFirst({
          where: {
            ...where,
            status: { in: ["PASSED", "FAILED"] },
            evaluation: { path: ["preview"], equals: preview },
          },
          orderBy: { createdAt: "desc" },
          select: { evaluation: true },
        }),
      ]);
      return {
        blockId: block.id,
        mastered: Boolean(mastered),
        attempts,
        source: latest?.source ?? ("starterCode" in block ? block.starterCode : ""),
        answer: latest?.answer ?? "",
        feedback: latest?.feedback ?? "Not assessed yet.",
        ...(assessed?.evaluation
          ? { evaluation: assessed.evaluation as unknown as Evaluation }
          : {}),
      };
    }),
  );
  return { lesson: publicLesson(definition), checkpoints, preview };
}

export async function interactiveAction(userId: string, raw: unknown) {
  const input = interactiveRequest.parse(raw);
  const { definition, preview, lesson } = await interactiveAccess(userId, input.lessonId);
  assert(definition.version === input.version, "Lesson changed. Reload before submitting.", 409);
  const block = definition.blocks.find((b) => b.id === input.blockId);
  assert(block && "exerciseId" in block, "Checkpoint not found", 404);
  const exercise = await db.courseExercise.findUnique({ where: { id: block.exerciseId } });
  assert(
    exercise?.lessonId === lesson.id && exercise.evaluationMode === "INTERACTIVE",
    "Invalid checkpoint binding",
    409,
  );
  if (input.action === "save") {
    await db.exerciseSubmission.upsert({
      where: {
        userId_requestId: {
          userId,
          requestId: `interactive-draft:${block.exerciseId}:${definition.version}`,
        },
      },
      create: {
        userId,
        requestId: `interactive-draft:${block.exerciseId}:${definition.version}`,
        exerciseId: block.exerciseId,
        source: input.source,
        answer: input.answer,
        contentVersion: definition.version,
        feedback: "Draft saved; not assessed.",
      },
      update: { source: input.source, answer: input.answer, createdAt: new Date() },
    });
    return { feedback: "Draft saved; not assessed." };
  }
  assert(
    (await consumeLimit(`interactive-execute:${userId}`, { window: 60, max: 6 })).allowed,
    "Execution limit reached. Wait a minute; your draft can still be saved.",
    429,
  );
  if (input.action === "run") {
    assert("tests" in block, "This checkpoint does not run code.");
    const example = block.tests.find((t) => !t.hidden)!;
    const execution = await executeRemote({
      languageId: block.language,
      source: input.source,
      stdin: example.stdin,
    });
    return { execution, feedback: "Practice run only. Submit for checkpoint assessment." };
  }
  assert(
    "tests" in block ? input.source.trim().length > 0 : input.answer.trim().length > 0,
    "Provide a response before submitting.",
  );
  const reservation = await transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
    const previous = await tx.exerciseSubmission.findUnique({
      where: { userId_requestId: { userId, requestId: input.requestId } },
    });
    if (previous) {
      assert(
        previous.exerciseId === block.exerciseId &&
          previous.contentVersion === definition.version &&
          previous.source === input.source &&
          previous.answer === input.answer,
        "Submission identifier conflict",
        409,
      );
      return { saved: previous, fresh: false };
    }
    // Reclaim abandoned reservations after the maximum possible remote run window.
    await tx.exerciseSubmission.updateMany({
      where: { userId, status: "RUNNING", createdAt: { lt: new Date(Date.now() - 180000) } },
      data: {
        status: "ERROR",
        feedback: "Execution interrupted. Submit again; your work is saved.",
      },
    });
    assert(
      !(await tx.exerciseSubmission.findFirst({ where: { userId, status: "RUNNING" } })),
      "An assessment is already running. Wait before submitting again.",
      409,
    );
    return {
      fresh: true,
      saved: await tx.exerciseSubmission.create({
        data: {
          userId,
          requestId: input.requestId,
          exerciseId: block.exerciseId,
          source: input.source,
          answer: input.answer,
          contentVersion: definition.version,
          status: "RUNNING",
          feedback: "Assessment in progress. Reload to check its status.",
        },
      }),
    };
  });
  if (!reservation.fresh)
    return { feedback: reservation.saved.feedback, evaluation: reservation.saved.evaluation };
  let result;
  try {
    result = await gradeInteractive(block, input.source, input.answer);
  } catch {
    result = {
      passed: false,
      outcomes: [],
      feedback: "Execution failed. Your work is saved; retry when the service recovers.",
    };
  }
  try {
    await transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
      const current = await interactiveAccess(userId, lesson.id, tx);
      assert(
        JSON.stringify(current.definition) === JSON.stringify(definition) &&
          current.preview === preview,
        "Lesson changed during assessment. Reload and retry.",
        409,
      );
      await tx.exerciseSubmission.update({
        where: { id: reservation.saved.id },
        data: {
          status: result.passed ? "PASSED" : "FAILED",
          feedback: result.feedback,
          evaluation: { ...result, preview } as Prisma.InputJsonValue,
        },
      });
      await tx.enrollment.update({
        where: { userId_courseId: { userId, courseId: lesson.module.courseId } },
        data: { lastActivityAt: new Date(), lastLessonId: lesson.id },
      });
    });
  } catch (error) {
    await db.exerciseSubmission.updateMany({
      where: { id: reservation.saved.id, status: "RUNNING" },
      data: {
        status: "ERROR",
        feedback:
          "Assessment interrupted or lesson changed. Reload and submit again; your work is saved.",
      },
    });
    throw error;
  }
  return { evaluation: result, feedback: result.feedback };
}

/** Preview passes never count. Existing recorded lesson completion is grandfathered. */
export async function assertInteractiveMastery(
  client: Tx,
  userId: string,
  lessonId: string,
  raw: unknown,
) {
  if (!raw) return;
  const definition = interactiveSchema.parse(raw);
  if (definition.status !== "PUBLISHED") return;
  if (await client.lessonProgress.findUnique({ where: { userId_lessonId: { userId, lessonId } } }))
    return;
  for (const block of definition.blocks) {
    if (!("exerciseId" in block) || !block.required) continue;
    assert(
      await client.exerciseSubmission.findFirst({
        where: {
          userId,
          exerciseId: block.exerciseId,
          contentVersion: definition.version,
          status: "PASSED",
          evaluation: { path: ["preview"], equals: false },
        },
      }),
      "Master all required interactive checkpoints before completing this lesson.",
    );
  }
}
