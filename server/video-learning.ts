import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "./db";
import { assert } from "./errors";
import { transaction, type Tx } from "./transactions";
import { normalizeResponse } from "@/lib/course-assessment";
import {
  VideoReferenceError,
  normalizeVideoReference,
  parseCaptionTracks,
  parseCloudflareStreamUid,
  parseYouTubeId,
  mediaOrigins,
  type MediaOptions,
} from "@/lib/video/providers";
import { cloudflarePlayback } from "./video-cloudflare";
import {
  emptyVideoGate,
  type CheckpointKind,
  type LessonVideoState,
  type LessonVideoView,
  type PublicCheckpoint,
  type VideoGate,
  type VideoPlaybackDescriptor,
  type VideoProgressView,
  type VideoProvider,
} from "@/lib/video/types";
import {
  initialProgress,
  nextProgress,
  safeDuration,
  type ProgressSnapshot,
} from "@/lib/video/progress";

const id = z.string().min(1).max(120);

export const videoProgressSchema = z
  .object({
    positionSeconds: z.number().finite().min(0).max(86400),
    durationSeconds: z.number().finite().min(1).max(86400).nullable(),
    playing: z.boolean(),
    playbackRate: z.number().finite().min(0.25).max(2).default(1),
    eventId: z.uuid(),
  })
  .strict();

export const checkpointActionSchema = z.discriminatedUnion("mode", [
  z
    .object({
      mode: z.literal("answer"),
      checkpointId: id,
      requestId: z.uuid(),
      answer: z.union([z.number().finite(), z.string().max(2000), z.boolean()]),
    })
    .strict(),
  z
    .object({
      mode: z.literal("coding-verify"),
      checkpointId: id,
      requestId: z.uuid(),
    })
    .strict(),
]);

export function videoMediaOptions(env: Record<string, string | undefined> = process.env): MediaOptions {
  const allowlist = (env.VIDEO_HOST_ALLOWLIST ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return {
    allowlist,
    appOrigin: env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    allowLocalHttp: env.APP_ENV === "development" || env.NODE_ENV === "development",
  };
}

export function defaultCompletionThreshold(env: Record<string, string | undefined> = process.env) {
  const value = Number(env.VIDEO_DEFAULT_COMPLETION_PERCENT ?? 90);
  return Number.isFinite(value) ? Math.min(100, Math.max(1, Math.round(value))) : 90;
}

type AssetLike = {
  provider: string;
  providerAssetId: string;
  thumbnailUrl: string | null;
  captions: unknown;
};

function captionsFor(asset: AssetLike, options: MediaOptions) {
  try {
    return parseCaptionTracks(asset.captions, options);
  } catch {
    return [];
  }
}

export function resolvePlayback(
  asset: AssetLike,
  options: MediaOptions = videoMediaOptions(),
): VideoPlaybackDescriptor {
  const provider = asset.provider as VideoProvider;
  const captions = captionsFor(asset, options);
  if (provider === "YOUTUBE") {
    const videoId = parseYouTubeId(asset.providerAssetId);
    if (!videoId)
      return {
        provider,
        playback: null,
        thumbnailUrl: null,
        captions,
        unavailable: "This YouTube reference is invalid. Ask an administrator to update it.",
      };
    const url = new URL(`https://www.youtube-nocookie.com/embed/${videoId}`);
    url.searchParams.set("enablejsapi", "1");
    url.searchParams.set("rel", "0");
    url.searchParams.set("modestbranding", "1");
    url.searchParams.set("playsinline", "1");
    url.searchParams.set("iv_load_policy", "3");
    try {
      url.searchParams.set("origin", new URL(options.appOrigin ?? "").origin);
    } catch {
      /* The embedding origin is optional for playback. */
    }
    return {
      provider,
      playback: { kind: "youtube", videoId, embedUrl: url.toString() },
      thumbnailUrl: asset.thumbnailUrl ?? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      captions,
      unavailable: null,
    };
  }
  if (provider === "CLOUDFLARE_STREAM") {
    const uid = parseCloudflareStreamUid(asset.providerAssetId);
    if (!uid)
      return {
        provider,
        playback: null,
        thumbnailUrl: null,
        captions,
        unavailable: "This Cloudflare Stream UID is invalid.",
      };
    const signed = cloudflarePlayback(uid);
    return {
      provider,
      playback: signed.hlsUrl ? { kind: "hls", src: signed.hlsUrl } : null,
      thumbnailUrl: asset.thumbnailUrl ?? signed.thumbnailUrl,
      captions,
      unavailable: signed.unavailable,
    };
  }
  if (provider === "HOSTED") {
    try {
      const src = normalizeVideoReference("HOSTED", asset.providerAssetId, options);
      return {
        provider,
        playback: { kind: new URL(src).pathname.endsWith(".m3u8") ? "hls" : "file", src },
        thumbnailUrl: asset.thumbnailUrl,
        captions,
        unavailable: null,
      };
    } catch (error) {
      return {
        provider,
        playback: null,
        thumbnailUrl: asset.thumbnailUrl,
        captions,
        unavailable:
          error instanceof VideoReferenceError
            ? error.message
            : "This hosted video reference is unavailable.",
      };
    }
  }
  return {
    provider,
    playback: null,
    thumbnailUrl: null,
    captions,
    unavailable: "This video provider is not supported.",
  };
}

async function lessonWithAccess(userId: string, lessonId: string, client: Tx | typeof db = db) {
  const lesson = await client.lesson.findUnique({
    where: { id: lessonId },
    select: {
      id: true,
      title: true,
      status: true,
      module: {
        select: {
          status: true,
          courseId: true,
          course: { select: { published: true } },
        },
      },
    },
  });
  assert(
    lesson && lesson.status === "PUBLISHED" && lesson.module.status === "PUBLISHED",
    "Lesson not found",
    404,
  );
  const enrollment = await client.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId: lesson.module.courseId } },
  });
  assert(enrollment, "Enroll in this course first.", 403);
  return { lesson, enrollment };
}

async function activeVideo(
  userId: string,
  lessonId: string,
  client: Tx | typeof db = db,
) {
  const access = await lessonWithAccess(userId, lessonId, client);
  const binding = await client.lessonVideo.findFirst({
    where: { lessonId, active: true },
    include: {
      videoAsset: true,
      checkpoints: {
        where: { archived: false },
        orderBy: { timestampSeconds: "asc" },
      },
      progress: { where: { userId } },
    },
  });
  return { ...access, binding };
}

function progressView(progress: {
  positionSeconds: number;
  durationSeconds: number | null;
  watchedSeconds: number;
  maxPositionSeconds: number;
  percent: number;
  completedAt: Date | null;
  lastPlayedAt: Date | null;
}): VideoProgressView {
  return {
    positionSeconds: progress.positionSeconds,
    durationSeconds: progress.durationSeconds,
    watchedSeconds: progress.watchedSeconds,
    maxPositionSeconds: progress.maxPositionSeconds,
    percent: progress.percent,
    completed: Boolean(progress.completedAt),
    completedAt: progress.completedAt?.toISOString() ?? null,
    lastPlayedAt: progress.lastPlayedAt?.toISOString() ?? null,
  };
}

function snapshotFromRow(progress: {
  positionSeconds: number;
  durationSeconds: number | null;
  watchedSeconds: number;
  maxPositionSeconds: number;
  percent: number;
  completedAt: Date | null;
  lastPlayedAt: Date | null;
  lastEventAt: Date;
  lastEventId: string | null;
}): ProgressSnapshot {
  return {
    positionSeconds: progress.positionSeconds,
    durationSeconds: progress.durationSeconds,
    watchedSeconds: progress.watchedSeconds,
    maxPositionSeconds: progress.maxPositionSeconds,
    percent: progress.percent,
    completed: Boolean(progress.completedAt),
    completedAt: progress.completedAt,
    lastPlayedAt: progress.lastPlayedAt,
    lastEventAt: progress.lastEventAt,
    lastEventId: progress.lastEventId,
  };
}

function checkpointKind(value: string): CheckpointKind {
  return value as CheckpointKind;
}

export async function lessonVideoState(userId: string, lessonId: string): Promise<LessonVideoState> {
  const { binding } = await activeVideo(userId, lessonId);
  if (!binding)
    return { lessonId, video: null, progress: null, gate: { ...emptyVideoGate } };

  const progress = binding.progress[0] ?? null;
  const checkpoints = binding.checkpoints;
  const attempts =
    checkpoints.length > 0
      ? await db.checkpointAttempt.findMany({
          where: { userId, checkpointId: { in: checkpoints.map((checkpoint) => checkpoint.id) } },
          select: { checkpointId: true, correct: true },
        })
      : [];
  const attemptSummary = new Map<string, { total: number; passed: boolean }>();
  for (const attempt of attempts) {
    const current = attemptSummary.get(attempt.checkpointId) ?? { total: 0, passed: false };
    attemptSummary.set(attempt.checkpointId, {
      total: current.total + 1,
      passed: current.passed || attempt.correct,
    });
  }
  const publicCheckpoints: PublicCheckpoint[] = checkpoints.map((checkpoint) => {
    const summary = attemptSummary.get(checkpoint.id);
    return {
      id: checkpoint.id,
      timestampSeconds: checkpoint.timestampSeconds,
      kind: checkpointKind(checkpoint.kind),
      prompt: checkpoint.prompt,
      options: checkpoint.options,
      required: checkpoint.required,
      passed: summary?.passed ?? false,
      attempts: summary?.total ?? 0,
      exerciseId: checkpoint.exerciseId,
    };
  });
  const required = publicCheckpoints.filter((checkpoint) => checkpoint.required);
  const passedRequired = required.filter((checkpoint) => checkpoint.passed).length;
  const videoComplete = Boolean(progress?.completedAt);
  const checkpointsComplete = passedRequired === required.length;
  const gate: VideoGate = {
    ready: (!binding.required || videoComplete) && checkpointsComplete,
    required: binding.required,
    videoComplete,
    checkpointsComplete,
    requiredCheckpoints: required.length,
    passedRequiredCheckpoints: passedRequired,
    threshold: binding.completionThreshold,
    percent: progress?.percent ?? 0,
    message: !binding.required || videoComplete
      ? checkpointsComplete
        ? null
        : `Pass ${required.length - passedRequired} required video checkpoint${required.length - passedRequired === 1 ? "" : "s"} to complete this lesson.`
      : checkpointsComplete
        ? `Watch at least ${binding.completionThreshold}% of the video to complete this lesson.`
        : `Watch at least ${binding.completionThreshold}% of the video and pass the required checkpoints.`,
  };
  const playback = resolvePlayback(binding.videoAsset);
  const video: LessonVideoView = {
    id: binding.id,
    provider: binding.videoAsset.provider as VideoProvider,
    title: binding.videoAsset.title,
    description: binding.videoAsset.description,
    durationSeconds: binding.videoAsset.durationSeconds,
    thumbnailUrl: playback.thumbnailUrl,
    captions: playback.captions,
    playback: playback.playback,
    unavailable: playback.unavailable,
    completionThreshold: binding.completionThreshold,
    required: binding.required,
    checkpoints: publicCheckpoints,
  };
  return {
    lessonId,
    video,
    progress: progress ? progressView(progress) : null,
    gate,
  };
}

export async function saveVideoProgress(
  userId: string,
  lessonId: string,
  raw: unknown,
  now = new Date(),
): Promise<VideoProgressView> {
  const input = videoProgressSchema.parse(raw);
  const { binding, lesson } = await activeVideo(userId, lessonId);
  assert(binding, "This lesson has no active video.", 404);

  return transaction(async (tx) => {
    // void cannot be deserialized by Prisma; cast the advisory lock result to text.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`video-progress:${userId}:${binding.id}`}))::text`;
    const existing = await tx.videoProgress.findUnique({
      where: { userId_lessonVideoId: { userId, lessonVideoId: binding.id } },
    });
    const previous = existing ? snapshotFromRow(existing) : initialProgress(now);
    const next = nextProgress(
      previous,
      input,
      now,
      binding.completionThreshold,
      binding.videoAsset.durationSeconds,
    );
    if (next.duplicate && existing) return progressView(existing);

    const fields = {
      positionSeconds: next.positionSeconds,
      durationSeconds: next.durationSeconds,
      watchedSeconds: next.watchedSeconds,
      maxPositionSeconds: next.maxPositionSeconds,
      percent: next.percent,
      completedAt: next.completedAt,
      lastPlayedAt: next.lastPlayedAt,
      lastEventAt: next.lastEventAt,
      lastEventId: next.lastEventId,
    };
    const saved = await tx.videoProgress.upsert({
      where: { userId_lessonVideoId: { userId, lessonVideoId: binding.id } },
      create: { userId, lessonVideoId: binding.id, ...fields },
      update: fields,
    });
    await tx.enrollment.updateMany({
      where: { userId, courseId: lesson.module.courseId },
      data: { lastActivityAt: now, lastLessonId: lesson.id },
    });
    return progressView(saved);
  });
}

function normalizedShort(value: string) {
  return normalizeResponse(value).toLowerCase();
}

async function attemptPassed(userId: string, checkpointId: string) {
  return Boolean(
    await db.checkpointAttempt.findFirst({
      where: { userId, checkpointId, correct: true },
      select: { id: true },
    }),
  );
}

export async function recordCheckpointAttempt(
  userId: string,
  lessonId: string,
  raw: unknown,
) {
  const input = checkpointActionSchema.parse(raw);
  const checkpoint = await db.lessonCheckpoint.findFirst({
    where: {
      id: input.checkpointId,
      archived: false,
      lessonVideo: { active: true, lessonId },
    },
    include: {
      lessonVideo: {
        include: {
          lesson: { select: { module: { select: { courseId: true } } } },
        },
      },
    },
  });
  assert(checkpoint, "Checkpoint not found", 404);
  assert(
    await db.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId,
          courseId: checkpoint.lessonVideo.lesson.module.courseId,
        },
      },
    }),
    "Enroll in this course first.",
    403,
  );

  const existing = await db.checkpointAttempt.findUnique({
    where: { userId_requestId: { userId, requestId: input.requestId } },
  });
  if (existing) {
    assert(existing.checkpointId === checkpoint.id, "Attempt identifier conflict", 409);
    return {
      attempt: {
        id: existing.id,
        correct: existing.correct,
        feedback: existing.feedback,
        createdAt: existing.createdAt.toISOString(),
      },
      correct: existing.correct,
      passed: await attemptPassed(userId, checkpoint.id),
      feedback: existing.feedback,
      explanation: checkpoint.explanation,
      correctOption: checkpoint.correctOption,
    };
  }

  const kind = checkpointKind(checkpoint.kind);
  let correct = false;
  let answer: Prisma.InputJsonValue;
  let feedback = "";

  if (kind === "CODING") {
    assert(input.mode === "coding-verify", "Open the coding workspace to complete this checkpoint.", 400);
    assert(checkpoint.exerciseId, "This coding checkpoint is not linked to an exercise.", 400);
    const submission = await db.exerciseSubmission.findFirst({
      where: { userId, exerciseId: checkpoint.exerciseId, status: "PASSED" },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true },
    });
    assert(
      submission,
      "Submit a passing solution for the linked coding exercise before verifying this checkpoint.",
      400,
    );
    correct = true;
    answer = {
      exerciseId: checkpoint.exerciseId,
      submissionId: submission.id,
      status: submission.status,
    };
    feedback = "Coding checkpoint passed.";
  } else {
    assert(input.mode === "answer", "Answer this checkpoint to continue.", 400);
    if (kind === "SHORT_ANSWER") {
      assert(typeof input.answer === "string", "Enter a short answer.", 400);
      const value = input.answer.trim();
      assert(value.length > 0, "Enter a short answer.", 400);
      assert(checkpoint.acceptedAnswers.length > 0, "This checkpoint has no accepted answers.", 500);
      correct = checkpoint.acceptedAnswers.some(
        (accepted) => normalizedShort(accepted) === normalizedShort(value),
      );
      answer = value;
      feedback = correct
        ? "Correct. " + checkpoint.explanation
        : "Not correct yet. Review the explanation and try again.";
    } else {
      const options =
        kind === "TRUE_FALSE" && checkpoint.options.length === 0
          ? ["True", "False"]
          : checkpoint.options;
      assert(options.length >= 2, "This checkpoint has no answer options.", 500);
      assert(
        checkpoint.correctOption !== null &&
          checkpoint.correctOption >= 0 &&
          checkpoint.correctOption < options.length,
        "This checkpoint has no valid answer key.",
        500,
      );
      let selected: number;
      if (kind === "TRUE_FALSE") {
        if (typeof input.answer === "boolean") selected = input.answer ? 0 : 1;
        else if (typeof input.answer === "number" && [0, 1].includes(input.answer))
          selected = input.answer;
        else if (typeof input.answer === "string") {
          const value = input.answer.trim().toLowerCase();
          selected = ["true", "t", "yes"].includes(value) ? 0 : 1;
        } else {
          assert(false, "Choose True or False.", 400);
        }
      } else {
        assert(
          typeof input.answer === "number" &&
            Number.isInteger(input.answer) &&
            input.answer >= 0 &&
            input.answer < options.length,
          "Choose a valid option.",
          400,
        );
        selected = input.answer;
      }
      correct = selected === checkpoint.correctOption;
      answer = selected;
      feedback = correct
        ? "Correct. " + checkpoint.explanation
        : "Not correct yet. Review the explanation and try again.";
    }
  }

  let attempt;
  try {
    attempt = await db.checkpointAttempt.create({
      data: {
        userId,
        checkpointId: checkpoint.id,
        requestId: input.requestId,
        answer,
        correct,
        feedback,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      attempt = await db.checkpointAttempt.findUniqueOrThrow({
        where: { userId_requestId: { userId, requestId: input.requestId } },
      });
    } else {
      throw error;
    }
  }

  return {
    attempt: {
      id: attempt.id,
      correct: attempt.correct,
      feedback: attempt.feedback,
      createdAt: attempt.createdAt.toISOString(),
    },
    correct,
    passed: correct || (await attemptPassed(userId, checkpoint.id)),
    feedback: attempt.feedback,
    explanation: checkpoint.explanation,
    correctOption: checkpoint.correctOption,
  };
}

export async function assertVideoRequirements(tx: Tx, userId: string, lessonId: string) {
  const binding = await tx.lessonVideo.findFirst({
    where: { lessonId, active: true },
    select: {
      required: true,
      completionThreshold: true,
      progress: {
        where: { userId },
        select: { completedAt: true, percent: true },
      },
      checkpoints: {
        where: { archived: false, required: true },
        select: { id: true },
      },
    },
  });
  if (!binding) return;
  if (binding.required)
    assert(
      binding.progress[0]?.completedAt,
      `Watch at least ${binding.completionThreshold}% of this lesson's video before completing it.`,
    );
  if (binding.checkpoints.length > 0) {
    const passed = await tx.checkpointAttempt.findMany({
      where: {
        userId,
        correct: true,
        checkpointId: { in: binding.checkpoints.map((checkpoint) => checkpoint.id) },
      },
      distinct: ["checkpointId"],
      select: { checkpointId: true },
    });
    assert(
      passed.length === binding.checkpoints.length,
      "Pass every required video checkpoint before completing this lesson.",
    );
  }
}

export async function fullVideoForAdmin(lessonId: string) {
  const video = await db.lessonVideo.findUnique({
    where: { lessonId },
    include: {
      videoAsset: true,
      checkpoints: { orderBy: { timestampSeconds: "asc" } },
      _count: { select: { progress: true } },
    },
  });
  if (!video) return null;
  const attemptCount = video.checkpoints.length
    ? await db.checkpointAttempt.count({
        where: { checkpointId: { in: video.checkpoints.map((checkpoint) => checkpoint.id) } },
      })
    : 0;
  const playback = resolvePlayback(video.videoAsset);
  return {
    id: video.id,
    provider: video.videoAsset.provider as VideoProvider,
    providerAssetId: video.videoAsset.providerAssetId,
    title: video.videoAsset.title,
    description: video.videoAsset.description,
    durationSeconds: video.videoAsset.durationSeconds,
    thumbnailUrl: video.videoAsset.thumbnailUrl,
    captions: playback.captions,
    status: video.videoAsset.status,
    completionThreshold: video.completionThreshold,
    required: video.required,
    active: video.active,
    progressCount: video._count.progress,
    attemptCount,
    playback: playback.playback,
    unavailable: playback.unavailable,
    checkpoints: video.checkpoints.map((checkpoint) => ({
      id: checkpoint.id,
      timestampSeconds: checkpoint.timestampSeconds,
      kind: checkpoint.kind,
      prompt: checkpoint.prompt,
      options: checkpoint.options,
      correctOption: checkpoint.correctOption,
      acceptedAnswers: checkpoint.acceptedAnswers,
      explanation: checkpoint.explanation,
      required: checkpoint.required,
      exerciseId: checkpoint.exerciseId,
      archived: checkpoint.archived,
    })),
  };
}

export async function lessonVideoExists(lessonId: string) {
  return Boolean(await db.lessonVideo.findUnique({ where: { lessonId }, select: { id: true } }));
}

export { safeDuration, mediaOrigins };
