import { z } from "zod";
import { db } from "./db";
import { assert } from "./errors";
import { transaction } from "./transactions";
import {
  VideoReferenceError,
  normalizeVideoReference,
  parseCaptionTracks,
} from "@/lib/video/providers";
import { CHECKPOINT_KINDS, VIDEO_PROVIDERS } from "@/lib/video/types";
import {
  defaultCompletionThreshold,
  fullVideoForAdmin,
  videoMediaOptions,
} from "./video-learning";

const id = z.string().min(1).max(120);
const optionalUrl = z.string().trim().max(2000).nullable().default(null);

const captionSchema = z
  .object({
    src: z.string().trim().min(1).max(2000),
    label: z.string().trim().min(1).max(80),
    srclang: z.string().trim().min(2).max(10),
    default: z.boolean().default(false),
  })
  .strict();

export const saveLessonVideoSchema = z
  .object({
    lessonId: id,
    provider: z.enum(VIDEO_PROVIDERS),
    reference: z.string().trim().min(1).max(2000),
    title: z.string().trim().min(1).max(200),
    description: z.string().max(8000).default(""),
    durationSeconds: z.number().int().min(1).max(86400).nullable().default(null),
    thumbnailUrl: optionalUrl,
    captions: z.array(captionSchema).max(12).default([]),
    completionThreshold: z.number().int().min(1).max(100).default(defaultCompletionThreshold()),
    required: z.boolean().default(true),
    active: z.boolean().default(true),
    confirmReset: z.boolean().default(false),
  })
  .strict();

const checkpointBase = {
  lessonId: id,
  checkpointId: id.optional(),
  timestampSeconds: z.number().int().min(0).max(86400),
  prompt: z.string().trim().min(1).max(4000),
  explanation: z.string().max(8000).default(""),
  required: z.boolean().default(false),
  confirmReset: z.boolean().default(false),
};

const mcqCheckpoint = z
  .object({
    ...checkpointBase,
    kind: z.enum(["MCQ", "KNOWLEDGE_CHECK"]),
    options: z.array(z.string().trim().min(1).max(500)).min(2).max(8),
    correctOption: z.number().int().min(0).max(7),
    acceptedAnswers: z.array(z.string()).max(0).default([]),
    exerciseId: z.null().default(null),
  })
  .strict();

const trueFalseCheckpoint = z
  .object({
    ...checkpointBase,
    kind: z.literal("TRUE_FALSE"),
    options: z.array(z.string()).max(2).default(["True", "False"]),
    correctOption: z.union([z.literal(0), z.literal(1)]),
    acceptedAnswers: z.array(z.string()).max(0).default([]),
    exerciseId: z.null().default(null),
  })
  .strict();

const shortAnswerCheckpoint = z
  .object({
    ...checkpointBase,
    kind: z.literal("SHORT_ANSWER"),
    options: z.array(z.string()).max(0).default([]),
    correctOption: z.null().default(null),
    acceptedAnswers: z.array(z.string().trim().min(1).max(500)).min(1).max(10),
    exerciseId: z.null().default(null),
  })
  .strict();

const codingCheckpoint = z
  .object({
    ...checkpointBase,
    kind: z.literal("CODING"),
    options: z.array(z.string()).max(0).default([]),
    correctOption: z.null().default(null),
    acceptedAnswers: z.array(z.string()).max(0).default([]),
    exerciseId: id,
  })
  .strict();

export const saveCheckpointSchema = z.discriminatedUnion("kind", [
  mcqCheckpoint,
  trueFalseCheckpoint,
  shortAnswerCheckpoint,
  codingCheckpoint,
]);

function checkedMedia<T>(operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    if (error instanceof VideoReferenceError) assert(false, error.message, 400);
    throw error;
  }
}

export async function saveLessonVideo(raw: unknown) {
  const data = saveLessonVideoSchema.parse(raw);
  const options = videoMediaOptions();
  const lesson = await db.lesson.findUnique({
    where: { id: data.lessonId },
    select: { id: true, title: true, module: { select: { courseId: true } } },
  });
  assert(lesson, "Lesson not found", 404);
  const providerAssetId = checkedMedia(() =>
    normalizeVideoReference(data.provider, data.reference, options),
  );
  const thumbnailUrl = data.thumbnailUrl
    ? checkedMedia(() => normalizeVideoReference("HOSTED", data.thumbnailUrl!, options))
    : null;
  const captions = checkedMedia(() => parseCaptionTracks(data.captions, options));

  const result = await transaction(async (tx) => {
    const asset = await tx.videoAsset.upsert({
      where: {
        provider_providerAssetId: {
          provider: data.provider,
          providerAssetId,
        },
      },
      create: {
        provider: data.provider,
        providerAssetId,
        title: data.title,
        description: data.description,
        durationSeconds: data.durationSeconds,
        thumbnailUrl,
        captions,
        status: "ACTIVE",
      },
      update: {
        title: data.title,
        description: data.description,
        durationSeconds: data.durationSeconds,
        thumbnailUrl,
        captions,
        status: "ACTIVE",
      },
    });
    const existing = await tx.lessonVideo.findUnique({
      where: { lessonId: lesson.id },
      include: {
        _count: { select: { progress: true, checkpoints: true } },
      },
    });
    const sameAsset = existing?.videoAssetId === asset.id;
    const attemptCount = existing
      ? await tx.checkpointAttempt.count({
          where: { checkpoint: { lessonVideoId: existing.id } },
        })
      : 0;
    const hasLearnerData =
      (existing?._count.progress ?? 0) > 0 || attemptCount > 0 || (existing?._count.checkpoints ?? 0) > 0;
    if (existing && !sameAsset && hasLearnerData)
      assert(
        data.confirmReset,
        "Changing the video resets watch progress, checkpoints and attempts. Confirm the reset before saving.",
        409,
      );
    if (existing && !sameAsset && data.confirmReset) {
      await tx.checkpointAttempt.deleteMany({
        where: { checkpoint: { lessonVideoId: existing.id } },
      });
      await tx.lessonCheckpoint.deleteMany({ where: { lessonVideoId: existing.id } });
      await tx.videoProgress.deleteMany({ where: { lessonVideoId: existing.id } });
    }
    const video = existing
      ? await tx.lessonVideo.update({
          where: { id: existing.id },
          data: {
            videoAssetId: asset.id,
            completionThreshold: data.completionThreshold,
            required: data.required,
            active: data.active,
          },
        })
      : await tx.lessonVideo.create({
          data: {
            lessonId: lesson.id,
            videoAssetId: asset.id,
            completionThreshold: data.completionThreshold,
            required: data.required,
            active: data.active,
          },
        });
    if (existing && !sameAsset) {
      const remaining = await tx.lessonVideo.count({
        where: { videoAssetId: existing.videoAssetId },
      });
      if (remaining === 0)
        await tx.videoAsset.update({
          where: { id: existing.videoAssetId },
          data: { status: "ARCHIVED" },
        });
    }
    return video;
  });
  return { videoId: result.id, ...(await fullVideoForAdmin(lesson.id)) };
}

export async function removeLessonVideo(lessonId: string) {
  const video = await db.lessonVideo.findUnique({
    where: { lessonId },
    select: { id: true },
  });
  assert(video, "This lesson has no video.", 404);
  await db.lessonVideo.update({ where: { id: video.id }, data: { active: false } });
  return { active: false };
}

export async function saveLessonCheckpoint(raw: unknown) {
  const data = saveCheckpointSchema.parse(raw);
  const video = await db.lessonVideo.findUnique({
    where: { lessonId: data.lessonId },
    include: { videoAsset: { select: { durationSeconds: true } } },
  });
  assert(video, "Add a video to this lesson before adding checkpoints.", 404);
  const duration = video.videoAsset.durationSeconds;
  if (duration !== null)
    assert(
      data.timestampSeconds < duration,
      "The checkpoint timestamp must be before the end of the video.",
      400,
    );
  if (data.kind === "CODING")
    assert(
      await db.courseExercise.findFirst({
        where: { id: data.exerciseId, lessonId: data.lessonId },
        select: { id: true, evaluationMode: true },
      }).then((exercise) => exercise && exercise.evaluationMode !== "INTERACTIVE"),
      "Choose an existing non-interactive coding exercise from this lesson.",
      400,
    );

  const normalized = {
    options:
      data.kind === "TRUE_FALSE"
        ? ["True", "False"]
        : data.kind === "MCQ" || data.kind === "KNOWLEDGE_CHECK"
          ? data.options
          : [],
    correctOption: data.kind === "SHORT_ANSWER" || data.kind === "CODING" ? null : data.correctOption,
    acceptedAnswers: data.kind === "SHORT_ANSWER" ? data.acceptedAnswers : [],
    exerciseId: data.kind === "CODING" ? data.exerciseId : null,
  };

  const result = await transaction(async (tx) => {
    const existing = data.checkpointId
      ? await tx.lessonCheckpoint.findFirst({
          where: { id: data.checkpointId, lessonVideoId: video.id },
        })
      : null;
    if (data.checkpointId) assert(existing, "Checkpoint not found", 404);
    const duplicate = await tx.lessonCheckpoint.findFirst({
      where: {
        lessonVideoId: video.id,
        timestampSeconds: data.timestampSeconds,
        ...(existing ? { id: { not: existing.id } } : {}),
      },
      select: { id: true },
    });
    assert(!duplicate, "A checkpoint already exists at this timestamp.", 409);
    const answerChanged =
      existing &&
      (existing.kind !== data.kind ||
        existing.correctOption !== normalized.correctOption ||
        existing.exerciseId !== normalized.exerciseId ||
        JSON.stringify(existing.options) !== JSON.stringify(normalized.options) ||
        JSON.stringify(existing.acceptedAnswers) !== JSON.stringify(normalized.acceptedAnswers));
    if (existing && answerChanged) {
      const attempts = await tx.checkpointAttempt.count({
        where: { checkpointId: existing.id },
      });
      if (attempts > 0)
        assert(
          data.confirmReset,
          "Changing the answer key deletes existing learner attempts. Confirm the reset before saving.",
          409,
        );
      if (data.confirmReset)
        await tx.checkpointAttempt.deleteMany({ where: { checkpointId: existing.id } });
    }
    const fields = {
      timestampSeconds: data.timestampSeconds,
      kind: data.kind,
      prompt: data.prompt,
      explanation: data.explanation,
      required: data.required,
      ...normalized,
    };
    return existing
      ? tx.lessonCheckpoint.update({ where: { id: existing.id }, data: fields })
      : tx.lessonCheckpoint.create({
          data: { lessonVideoId: video.id, ...fields },
        });
  });
  return { checkpointId: result.id, ...(await fullVideoForAdmin(data.lessonId)) };
}

export async function removeLessonCheckpoint(lessonId: string, checkpointId: string) {
  const checkpoint = await db.lessonCheckpoint.findFirst({
    where: { id: checkpointId, lessonVideo: { lessonId } },
    select: { id: true },
  });
  assert(checkpoint, "Checkpoint not found", 404);
  await db.lessonCheckpoint.update({
    where: { id: checkpoint.id },
    data: { archived: true },
  });
  return { archived: true };
}

export { CHECKPOINT_KINDS };
