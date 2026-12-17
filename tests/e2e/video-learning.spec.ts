import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db } from "../../server/db";
import { saveLessonCheckpoint, saveLessonVideo } from "../../server/video-content";

if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error("Isolated database required");
const fixtureUrl = process.env.VIDEO_BROWSER_FIXTURE_URL;
if (!fixtureUrl) throw new Error("VIDEO_BROWSER_FIXTURE_URL is required");
const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3004";
const id = `video-browser-${randomUUID()}`;
const categoryId = `video-browser-category-${randomUUID()}`;
const courseSlug = `video-browser-course-${randomUUID()}`;
const courseId = courseSlug;
const moduleId = `video-browser-module-${randomUUID()}`;
const lessonId = `video-browser-lesson-${randomUUID()}`;
const nextLessonId = `video-browser-next-${randomUUID()}`;
const exerciseId = `video-browser-exercise-${randomUUID()}`;
const password = "Video-Browser-Test-2026!";
const email = `${id}@example.test`;
const videoTitle = "Authorized fixture walkthrough";

test.beforeAll(async () => {
  await db.user.create({
    data: {
      id,
      name: "Video reviewer",
      email,
      emailVerified: true,
      role: "ADMIN",
      profile: { create: { onboardingComplete: true } },
      accounts: {
        create: {
          id: `${id}-account`,
          accountId: id,
          providerId: "credential",
          password: await hashPassword(password),
        },
      },
    },
  });
  await db.category.create({
    data: { id: categoryId, name: categoryId, slug: categoryId },
  });
  await db.course.create({
    data: {
      id: courseId,
      slug: courseSlug,
      title: "Browser video learning fixture",
      subtitle: "Disposable browser-test course",
      description: "Synthetic course used only by the isolated video browser test.",
      categoryId,
      skills: [],
      outcomes: [],
      requirements: [],
      durationMinutes: 20,
      published: true,
    },
  });
  await db.module.create({
    data: {
      id: moduleId,
      title: "Video module",
      position: 0,
      courseId,
      status: "PUBLISHED",
    },
  });
  await db.lesson.create({
    data: {
      id: lessonId,
      title: "Browser video lesson",
      content: "Watch the synthetic fixture and complete the checkpoints.",
      position: 0,
      moduleId,
      status: "PUBLISHED",
      durationMinutes: 10,
    },
  });
  await db.lesson.create({
    data: {
      id: nextLessonId,
      title: "Next steps",
      content: "The next lesson in the browser fixture.",
      position: 1,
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
  await db.enrollment.create({ data: { userId: id, courseId } });
  await saveLessonVideo({
    lessonId,
    provider: "HOSTED",
    reference: fixtureUrl,
    title: videoTitle,
    description:
      "Synthetic test video generated locally. No real course content is stored in the repository.",
    durationSeconds: 20,
    thumbnailUrl: null,
    captions: [],
    completionThreshold: 90,
    required: true,
    active: true,
    confirmReset: false,
  });
  await saveLessonCheckpoint({
    lessonId,
    kind: "MCQ",
    timestampSeconds: 4,
    prompt: "Which statement repeats while a condition holds?",
    options: ["while", "if", "return"],
    correctOption: 0,
    acceptedAnswers: [],
    exerciseId: null,
    explanation: "A while loop repeats while its condition is true.",
    required: true,
    confirmReset: false,
  });
  await saveLessonCheckpoint({
    lessonId,
    kind: "CODING",
    timestampSeconds: 8,
    prompt: "Submit the linked exercise.",
    options: [],
    correctOption: null,
    acceptedAnswers: [],
    exerciseId,
    explanation: "A passing exercise submission unlocks verification.",
    required: true,
    confirmReset: false,
  });
});

test.afterAll(async () => {
  await db.auditLog.deleteMany({ where: { userId: id } });
  await db.user.deleteMany({ where: { id } });
  await db.course.deleteMany({ where: { id: courseId } });
  await db.videoAsset.deleteMany({
    where: { provider: "HOSTED", providerAssetId: fixtureUrl },
  });
  await db.category.deleteMany({ where: { id: categoryId } });
  await db.$disconnect();
});

test("hosted video, checkpoints, coding workspace, resume, mobile and admin authoring", async ({
  page,
}) => {
  test.setTimeout(300000);
  const login = await page.request.post(`${origin}/api/auth/sign-in/email`, {
    headers: { Origin: origin },
    data: { email, password },
  });
  expect(login.ok(), await login.text()).toBe(true);

  await page.goto(`/learn/${courseSlug}/${lessonId}`);
  await expect(
    page.getByRole("heading", { name: "Browser video lesson", level: 1 }),
  ).toBeVisible();
  const player = page.locator('[aria-label="Lesson video player"]').first();
  await expect(player).toBeVisible();
  await expect(player.locator("video")).toHaveCount(1);
  const progressBar = page.getByRole("progressbar", { name: "Video completion" });
  await expect(progressBar).toHaveAttribute("aria-valuenow", "0");
  await expect(page.getByRole("heading", { name: videoTitle })).toBeVisible();
  await expect(page.getByRole("button", { name: "Enter fullscreen" })).toBeVisible();
  await expect(page.getByLabel("Seek video")).toBeVisible();
  await expect(page.getByLabel("Video volume")).toBeVisible();

  await page.getByLabel("Playback speed").selectOption("2");
  await page.getByRole("button", { name: "Mute video" }).click();
  await expect(page.getByRole("button", { name: "Unmute video" })).toBeVisible();
  await page.getByRole("button", { name: "Unmute video" }).click();

  await page.getByRole("button", { name: "Play video" }).click();
  await expect(page.getByRole("button", { name: "Pause video" })).toBeVisible();
  const video = player.locator("video");
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0.4);
  await page.getByRole("button", { name: "Pause video" }).click();
  await expect(page.getByRole("button", { name: "Play video" })).toBeVisible();
  await page.getByRole("button", { name: "Play video" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Multiple choice" })).toBeVisible({
    timeout: 20000,
  });
  await expect(
    dialog.getByText("Which statement repeats while a condition holds?"),
  ).toBeVisible();
  await dialog.getByRole("radio", { name: "if" }).check();
  await dialog.getByRole("button", { name: "Submit answer" }).click();
  await expect(dialog.getByRole("status")).toContainText("Not correct yet.");
  await dialog.getByRole("button", { name: "Try again" }).click();
  await dialog.getByRole("radio", { name: "while" }).check();
  await dialog.getByRole("button", { name: "Submit answer" }).click();
  await expect(dialog.getByRole("status")).toContainText("Correct.");
  await dialog.getByRole("button", { name: "Continue video" }).click();
  await expect(dialog).toBeHidden();

  await expect(dialog.getByRole("heading", { name: "Coding checkpoint" })).toBeVisible({
    timeout: 20000,
  });
  await dialog.getByRole("button", { name: "Open coding workspace" }).click();
  await expect(page.getByRole("heading", { name: "Coding workspace" })).toBeVisible();
  const workspace = page.locator("#video-workspace");
  await workspace.getByLabel("Exercise response").fill("360");
  await workspace.getByRole("button", { name: "Check response" }).click();
  await expect(
    workspace.getByText("Correct response. Explain the reasoning before moving on."),
  ).toBeVisible();
  const codingRow = page
    .getByRole("listitem")
    .filter({ hasText: "Submit the linked exercise." });
  await expect(codingRow.getByRole("button", { name: "Verify" })).toBeVisible();
  await codingRow.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByText("Coding checkpoint verified.")).toBeVisible();
  await expect(codingRow.getByText("Passed", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close code" }).click();
  await expect(page.getByRole("heading", { name: "Coding workspace" })).toBeHidden();

  await page.reload();
  await expect(page.getByText(/Resumes at 0:0[89]/)).toBeVisible();
  await expect
    .poll(async () => Number(await progressBar.getAttribute("aria-valuenow")))
    .toBeGreaterThanOrEqual(35);
  const curriculum = page.getByRole("navigation", { name: "Course curriculum" });
  const videoLessonLink = curriculum.getByRole("link", { name: /Browser video lesson/ });
  await expect(videoLessonLink.locator('[aria-label="Video in progress"]')).toBeVisible();
  await expect(videoLessonLink).toContainText("0:20");
  await expect(videoLessonLink).toContainText("%");

  await page.getByRole("link", { name: "Next lesson" }).click();
  await expect(
    page.getByRole("heading", { name: "Next steps", level: 1 }),
  ).toBeVisible();
  await expect.poll(async () => {
    const enrollment = await db.enrollment.findUnique({
      where: { userId_courseId: { userId: id, courseId } },
      select: { lastLessonId: true },
    });
    return enrollment?.lastLessonId;
  }).toBe(nextLessonId);
  // After a refresh the last visited lesson is this page, so the resume link must
  // fall back to the other unfinished lesson with video progress.
  await page.reload();
  const resume = page.getByRole("link", { name: /Resume: Browser video lesson/ });
  await expect(resume).toBeVisible();
  await resume.click();
  await expect(
    page.getByRole("heading", { name: "Browser video lesson", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText(/Resumes at 0:0[89]/)).toBeVisible();

  await page.getByLabel("Playback speed").selectOption("2");
  await page.getByRole("button", { name: "Play video" }).click();
  const complete = page.getByRole("button", { name: /Mark complete/ });
  await expect(complete).toBeEnabled({ timeout: 30000 });
  await expect
    .poll(async () => Number(await progressBar.getAttribute("aria-valuenow")))
    .toBeGreaterThanOrEqual(90);
  await complete.click();
  await expect(page.getByRole("heading", { name: "Lesson complete" })).toBeVisible();
  await expect(
    curriculum.getByRole("link", { name: /Browser video lesson/ }).locator('[aria-label="Completed"]'),
  ).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await codingRow.getByRole("button", { name: "Review" }).click();
  const tabs = page.getByRole("tablist", { name: "Lesson workspace" });
  await expect(tabs).toBeVisible();
  await expect(tabs.getByRole("tab", { name: "Code" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("heading", { name: "Coding workspace" })).toBeVisible();
  await expect(player).toBeHidden();
  await tabs.getByRole("tab", { name: "Video" }).click();
  await expect(player).toBeVisible();
  await expect(page.getByRole("heading", { name: "Coding workspace" })).toBeHidden();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
  await page.screenshot({ path: ".local/video-browser/mobile.png", fullPage: true });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/admin/courses/${courseId}`);
  await page.getByText("1. Browser video lesson · ARTICLE", { exact: true }).click();
  const lessonDetails = page
    .locator("details")
    .filter({ has: page.getByText("1. Browser video lesson · ARTICLE", { exact: true }) })
    .first();
  const videoSection = lessonDetails
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Lesson video", exact: true }) });
  await expect(videoSection).toHaveCount(1);
  await expect(videoSection.getByLabel("Provider")).toHaveValue("HOSTED");
  await expect(videoSection.getByLabel("Hosted video URL")).toHaveValue(fixtureUrl);
  const preview = lessonDetails
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Preview", exact: true }) });
  await expect(preview.locator('[aria-label="Lesson video player"]')).toBeVisible();
  await preview.getByRole("button", { name: "Play video" }).click();
  await expect
    .poll(() =>
      preview.locator("video").evaluate((element: HTMLVideoElement) => element.currentTime),
    )
    .toBeGreaterThan(0.4);
  await preview.getByRole("button", { name: "Pause video" }).click();

  await videoSection
    .getByLabel("Hosted video URL")
    .fill("https://media.invalid.test/lesson.mp4");
  await videoSection.getByRole("button", { name: "Save video" }).click();
  await expect(videoSection.getByRole("alert")).toContainText("not allowlisted");
  await videoSection.getByLabel("Hosted video URL").fill(fixtureUrl);
  await videoSection.getByLabel("Video title").fill(`${videoTitle} edited`);
  await videoSection.getByRole("button", { name: "Save video" }).click();
  await expect(videoSection.getByText("Video saved.")).toBeVisible();

  await page.reload();
  await page.getByText("1. Browser video lesson · ARTICLE", { exact: true }).click();
  const reopenedDetails = page
    .locator("details")
    .filter({ has: page.getByText("1. Browser video lesson · ARTICLE", { exact: true }) })
    .first();
  const savedVideo = reopenedDetails
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Lesson video", exact: true }) });
  await expect(savedVideo.getByLabel("Video title")).toHaveValue(`${videoTitle} edited`);

  await reopenedDetails.getByText("Add a checkpoint", { exact: true }).click();
  const checkpointSection = reopenedDetails
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Checkpoints", exact: true }) });
  await checkpointSection.getByLabel("Type").selectOption("SHORT_ANSWER");
  await checkpointSection.getByLabel("Timestamp in seconds").fill("16");
  await checkpointSection
    .getByLabel("Prompt", { exact: true })
    .fill("Which condition stops the loop?");
  await checkpointSection
    .getByLabel("Accepted answers (one per line, case-insensitive)")
    .fill("A false condition");
  await checkpointSection
    .getByLabel("Explanation shown after an attempt")
    .fill("The loop exits when the condition is false.");
  await checkpointSection.getByRole("button", { name: "Add checkpoint" }).click();
  await expect(page.getByText("Checkpoint saved.")).toBeVisible();
  const addedCheckpoint = checkpointSection.getByText(
    "0:16 · Short answer · Which condition stops the loop?",
  );
  await expect(addedCheckpoint).toBeVisible();
  page.once("dialog", (confirmation) => void confirmation.accept());
  await checkpointSection
    .locator("div")
    .filter({ hasText: "0:16 · Short answer · Which condition stops the loop?" })
    .getByRole("button", { name: "Archive" })
    .last()
    .click();
  await expect(addedCheckpoint).toHaveCount(0);
});
