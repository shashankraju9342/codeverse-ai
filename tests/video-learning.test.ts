import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../server/db";
import { completeLesson, enroll } from "../server/learning";
import { submitExercise } from "../server/course-exercises";
import {
  lessonVideoState,
  recordCheckpointAttempt,
  saveVideoProgress,
} from "../server/video-learning";
import {
  removeLessonVideo,
  saveLessonCheckpoint,
  saveLessonVideo,
} from "../server/video-content";

if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error("Use the isolated test database for video learning tests.");

const user = "video-test-" + randomUUID();
const other = "video-test-" + randomUUID();
const categoryId = "video-category-" + randomUUID();
const courseId = "video-course-" + randomUUID();
const moduleId = "video-module-" + randomUUID();
const lessonId = "video-lesson-" + randomUUID();
const secondLessonId = "video-lesson-" + randomUUID();
const exerciseId = "video-exercise-" + randomUUID();
const reference = "/media/video-learning-fixture.mp4";
const replacementReference = "/media/video-learning-fixture-2.mp4";
const firstAssetId = "http://localhost:3000" + reference;
const secondAssetId = "http://localhost:3000" + replacementReference;
const duration = 100;
const threshold = 90;

const baseVideo = {
  lessonId,
  provider: "HOSTED" as const,
  reference,
  title: "Authorized fixture video",
  description: "Synthetic integration-test fixture. No media file is stored or served.",
  durationSeconds: duration,
  thumbnailUrl: null,
  captions: [],
  completionThreshold: threshold,
  required: true,
  active: true,
  confirmReset: false,
};

let mcqCheckpointId = "";
let codingCheckpointId = "";

beforeAll(async () => {
  for (const id of [user, other])
    await db.user.create({
      data: { id, name: "Video fixture", email: id + "@example.test", profile: { create: {} } },
    });
  await db.category.create({
    data: { id: categoryId, name: "Video fixture " + categoryId, slug: categoryId },
  });
  await db.course.create({
    data: {
      id: courseId,
      slug: courseId,
      title: "Video learning fixture",
      subtitle: "Integration fixture",
      description: "Synthetic course for video learning tests.",
      categoryId,
      skills: [],
      outcomes: [],
      requirements: [],
      durationMinutes: 10,
      published: true,
    },
  });
  await db.module.create({
    data: { id: moduleId, title: "Video module", position: 0, courseId, status: "PUBLISHED" },
  });
  for (const [id, position] of [
    [lessonId, 0],
    [secondLessonId, 1],
  ] as const)
    await db.lesson.create({
      data: {
        id,
        title: "Lesson " + (position + 1),
        content: "Fixture content",
        position,
        moduleId,
        status: "PUBLISHED",
      },
    });
  await db.courseExercise.create({
    data: {
      id: exerciseId,
      lessonId,
      title: "Return the total",
      kind: "NUMERIC",
      language: "python",
      topic: "Video fixture",
      statement: "Return 360.",
      acceptedAnswers: ["360"],
      explanation: "Any equivalent numeric representation is accepted.",
      referenceSolution: "return 360",
      required: false,
      position: 0,
    },
  });
  await enroll(user, courseId);
  await enroll(other, courseId);
});

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { userId: { in: [user, other] } } });
  await db.user.deleteMany({ where: { id: { in: [user, other] } } });
  await db.course.deleteMany({ where: { id: courseId } });
  await db.videoAsset.deleteMany({
    where: {
      provider: "HOSTED",
      providerAssetId: { in: [firstAssetId, secondAssetId] },
    },
  });
  await db.category.deleteMany({ where: { id: categoryId } });
  await db.$disconnect();
});

it("validates provider references and authoring payloads before saving", async () => {
  await expect(
    saveLessonVideo({ ...baseVideo, provider: "YOUTUBE", reference: "https://vimeo.com/123" }),
  ).rejects.toThrow(/YouTube video ID/);
  await expect(
    saveLessonVideo({ ...baseVideo, reference: "https://media.evil.test/lesson.mp4" }),
  ).rejects.toThrow(/not allowlisted/);
  await expect(
    saveLessonVideo({ ...baseVideo, completionThreshold: 101 }),
  ).rejects.toThrow();

  const saved = await saveLessonVideo(baseVideo);
  expect(saved.videoId).toBeTruthy();
  expect(saved.provider).toBe("HOSTED");
  expect(saved.playback).toEqual({ kind: "file", src: firstAssetId });
  expect(saved.completionThreshold).toBe(threshold);
  expect(saved.required).toBe(true);
  expect(saved.checkpoints).toEqual([]);

  mcqCheckpointId = (
    await saveLessonCheckpoint({
      lessonId,
      kind: "MCQ",
      timestampSeconds: 20,
      prompt: "Which statement repeats while a condition holds?",
      options: ["while", "if", "return"],
      correctOption: 0,
      acceptedAnswers: [],
      exerciseId: null,
      explanation: "A while loop repeats while its condition is true.",
      required: true,
      confirmReset: false,
    })
  ).checkpointId;
  await saveLessonCheckpoint({
    lessonId,
    kind: "TRUE_FALSE",
    timestampSeconds: 40,
    prompt: "A for loop can iterate over a range.",
    options: ["True", "False"],
    correctOption: 0,
    acceptedAnswers: [],
    exerciseId: null,
    explanation: "range produces a sequence that the loop walks.",
    required: false,
    confirmReset: false,
  });
  await expect(
    saveLessonCheckpoint({
      lessonId,
      kind: "MCQ",
      timestampSeconds: 20,
      prompt: "Duplicate timestamp",
      options: ["A", "B"],
      correctOption: 0,
      acceptedAnswers: [],
      exerciseId: null,
      explanation: "",
      required: false,
      confirmReset: false,
    }),
  ).rejects.toThrow(/already exists at this timestamp/);

  const state = await lessonVideoState(user, lessonId);
  expect(state.video?.checkpoints).toHaveLength(2);
  expect(state.gate.ready).toBe(false);
  expect(state.gate.requiredCheckpoints).toBe(1);
});

it("isolates progress, resists seek cheating, and gates completion on video and checkpoints", async () => {
  const started = new Date("2026-05-01T10:00:00.000Z");
  const at = (seconds: number) => new Date(started.getTime() + seconds * 1000);
  async function heartbeat(position: number, seconds: number, playing = true) {
    const body = {
      positionSeconds: position,
      durationSeconds: duration,
      playing,
      playbackRate: 1,
      eventId: randomUUID(),
    };
    return {
      body,
      state: await saveVideoProgress(user, lessonId, body, at(seconds)),
    };
  }

  await expect(completeLesson(user, lessonId)).rejects.toThrow(/Watch at least 90%/);
  await heartbeat(0, 0);
  const seek = await heartbeat(100, 1);
  expect(seek.state.watchedSeconds).toBe(0);
  expect(seek.state.percent).toBe(0);
  expect(seek.state.maxPositionSeconds).toBe(100);
  await heartbeat(0, 2, false);

  let last = await heartbeat(10, 12);
  for (let watched = 20; watched <= 90; watched += 10)
    last = await heartbeat(watched, watched + 2);
  expect(last.state.percent).toBe(threshold);
  expect(last.state.completed).toBe(true);
  expect(last.state.completedAt).not.toBeNull();

  const duplicate = await saveVideoProgress(user, lessonId, last.body, at(200));
  expect(duplicate.watchedSeconds).toBe(last.state.watchedSeconds);
  expect(duplicate.positionSeconds).toBe(last.state.positionSeconds);

  await expect(completeLesson(user, lessonId)).rejects.toThrow(/required video checkpoint/);

  const wrongRequest = randomUUID();
  const wrong = await recordCheckpointAttempt(user, lessonId, {
    mode: "answer",
    checkpointId: mcqCheckpointId,
    requestId: wrongRequest,
    answer: 1,
  });
  expect(wrong.correct).toBe(false);
  expect(wrong.passed).toBe(false);
  const duplicateAttempt = await recordCheckpointAttempt(user, lessonId, {
    mode: "answer",
    checkpointId: mcqCheckpointId,
    requestId: wrongRequest,
    answer: 1,
  });
  expect(duplicateAttempt.attempt?.id).toBe(wrong.attempt?.id);
  expect(
    await db.checkpointAttempt.count({
      where: { userId: user, checkpointId: mcqCheckpointId },
    }),
  ).toBe(1);

  const correct = await recordCheckpointAttempt(user, lessonId, {
    mode: "answer",
    checkpointId: mcqCheckpointId,
    requestId: randomUUID(),
    answer: 0,
  });
  expect(correct.correct).toBe(true);
  expect(correct.passed).toBe(true);

  const completion = await completeLesson(user, lessonId);
  expect(completion.completed).toBeGreaterThanOrEqual(1);
  const state = await lessonVideoState(user, lessonId);
  expect(state.progress?.completed).toBe(true);
  expect(state.gate.ready).toBe(true);
  expect(state.gate.passedRequiredCheckpoints).toBe(state.gate.requiredCheckpoints);

  const otherState = await lessonVideoState(other, lessonId);
  expect(otherState.progress).toBeNull();
  expect(otherState.gate.ready).toBe(false);
});

it("verifies coding checkpoints only from a passing exercise submission", async () => {
  codingCheckpointId = (
    await saveLessonCheckpoint({
      lessonId,
      kind: "CODING",
      timestampSeconds: 60,
      prompt: "Solve the linked exercise.",
      options: [],
      correctOption: null,
      acceptedAnswers: [],
      exerciseId,
      explanation: "A passing submission unlocks this checkpoint.",
      required: true,
      confirmReset: false,
    })
  ).checkpointId;

  await expect(
    recordCheckpointAttempt(user, lessonId, {
      mode: "coding-verify",
      checkpointId: codingCheckpointId,
      requestId: randomUUID(),
    }),
  ).rejects.toThrow(/passing solution/);

  const submission = await submitExercise(user, exerciseId, "", "360", true, randomUUID());
  expect(submission.status).toBe("PASSED");

  const verified = await recordCheckpointAttempt(user, lessonId, {
    mode: "coding-verify",
    checkpointId: codingCheckpointId,
    requestId: randomUUID(),
  });
  expect(verified.correct).toBe(true);
  expect(verified.passed).toBe(true);

  const state = await lessonVideoState(user, lessonId);
  expect(state.gate.requiredCheckpoints).toBe(2);
  expect(state.gate.passedRequiredCheckpoints).toBe(2);
  expect(state.gate.ready).toBe(true);
});

it("requires confirmation before changing an answer key with learner attempts", async () => {
  const changed = {
    lessonId,
    checkpointId: mcqCheckpointId,
    kind: "MCQ" as const,
    timestampSeconds: 20,
    prompt: "Which statement repeats while a condition holds?",
    options: ["while", "if", "return"],
    correctOption: 1,
    acceptedAnswers: [],
    exerciseId: null,
    explanation: "A while loop repeats while its condition is true.",
    required: true,
  };
  await expect(
    saveLessonCheckpoint({ ...changed, confirmReset: false }),
  ).rejects.toThrow(/Confirm the reset/);
  expect(
    await db.checkpointAttempt.count({ where: { checkpointId: mcqCheckpointId } }),
  ).toBe(2);

  await saveLessonCheckpoint({ ...changed, confirmReset: true });
  expect(
    await db.checkpointAttempt.count({ where: { checkpointId: mcqCheckpointId } }),
  ).toBe(0);
});

it("resets learner data only when a video replacement is confirmed", async () => {
  await expect(
    saveLessonVideo({ ...baseVideo, reference: replacementReference }),
  ).rejects.toThrow(/Confirm the reset/);

  const replaced = await saveLessonVideo({
    ...baseVideo,
    reference: replacementReference,
    confirmReset: true,
  });
  expect(replaced.playback).toEqual({ kind: "file", src: secondAssetId });
  expect(replaced.progressCount).toBe(0);
  expect(replaced.checkpoints).toHaveLength(0);

  const oldAsset = await db.videoAsset.findUnique({
    where: {
      provider_providerAssetId: { provider: "HOSTED", providerAssetId: firstAssetId },
    },
  });
  expect(oldAsset?.status).toBe("ARCHIVED");

  const state = await lessonVideoState(user, lessonId);
  expect(state.progress).toBeNull();
  expect(state.video?.checkpoints).toHaveLength(0);
  await expect(completeLesson(user, lessonId)).rejects.toThrow(/Watch at least 90%/);
});

it("hides a removed video and blocks new progress writes", async () => {
  const progress = await db.videoProgress.findFirst({
    where: { userId: user, lessonVideo: { lessonId } },
  });
  expect(progress).toBeNull();
  expect((await removeLessonVideo(lessonId)).active).toBe(false);
  const state = await lessonVideoState(user, lessonId);
  expect(state.video).toBeNull();
  expect(state.gate.ready).toBe(true);
  await expect(
    saveVideoProgress(
      user,
      lessonId,
      {
        positionSeconds: 1,
        durationSeconds: duration,
        playing: true,
        playbackRate: 1,
        eventId: randomUUID(),
      },
      new Date(),
    ),
  ).rejects.toThrow(/no active video/);
});
