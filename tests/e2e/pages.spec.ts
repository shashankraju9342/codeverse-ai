import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { db } from "../../server/db";
import { verifyAndSignIn } from "./auth-helpers";

test.setTimeout(180000);
const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

test("mobile navigation closes after settings and plan navigation", async ({ page }) => {
  const user = await createLearner(page);
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/courses");
    await expect(page.locator(".sidebar")).toBeHidden();
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page.locator(".sidebar").getByRole("link", { name: "Settings", exact: true }).click();
    await expect(page).toHaveURL(/settings/);
    await expect(page.locator(".sidebar")).toBeHidden();
    await page.getByLabel("Your name").fill("Mobile learner");
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page.getByRole("link", { name: "Create your study plan" }).click();
    await expect(page).toHaveURL(/gate\/study-plan/);
    await expect(page.locator(".sidebar")).toBeHidden();
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page.keyboard.press("Escape");
    await expect(page.locator(".sidebar")).toBeHidden();
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});

test("project drafts wait for hydration before accepting milestone selections", async ({
  page,
}) => {
  const user = await createLearner(page);
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/_next\/static\/chunks\/.*\.js(?:\?|$)/, async (route) => {
    await ready;
    await route.continue();
  });
  try {
    await page.goto("/projects/responsive-portfolio", { waitUntil: "domcontentloaded" });
    const boxes = page.getByRole("checkbox");
    await expect(boxes.first()).toBeDisabled();
    await expect(page.getByLabel("Repository URL", { exact: true })).toBeDisabled();
    await expect(page.getByLabel("Describe your approach")).toBeDisabled();
    release();
    await expect(boxes.first()).toBeEnabled();
    for (const box of await boxes.all()) await box.check();
    await page
      .getByLabel("Repository URL", { exact: true })
      .fill("https://github.com/example/hydration-check");
    await page
      .getByLabel("Describe your approach")
      .fill("A tested accessible portfolio with persistent milestone selections.");
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page.getByText("Awaiting review", { exact: true })).toBeVisible();
    await page.reload();
    for (const box of await boxes.all()) await expect(box).toBeChecked();
    const submission = await db.projectSubmission.findFirstOrThrow({ where: { userId: user.id } });
    expect(submission.milestones).toHaveLength(await boxes.count());
    expect(submission.submittedAt).not.toBeNull();
  } finally {
    release();
    await page.unrouteAll({ behavior: "wait" });
    await db.user.delete({ where: { id: user.id } });
  }
});

test("project drafts can be resumed and withdrawn from review", async ({ page }) => {
  const user = await createLearner(page);
  try {
    await page.goto("/projects/responsive-portfolio");
    await page.getByRole("button", { name: "Save progress" }).click();
    await expect(page.getByText("Saved successfully")).toBeVisible();
    await page.reload();
    for (const box of await page.getByRole("checkbox").all()) await box.check();
    await page
      .getByLabel("Repository URL", { exact: true })
      .fill("https://github.com/example/audit");
    await page
      .getByLabel("Describe your approach")
      .fill("A responsive accessible portfolio with tested keyboard navigation.");
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page.getByText("Awaiting review", { exact: true })).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "Save progress" }).click();
    await expect(page.getByText("Saved successfully")).toBeVisible();
    await expect(page.getByText("Awaiting review", { exact: true })).toHaveCount(0);
    expect(
      (await db.projectSubmission.findFirstOrThrow({ where: { userId: user.id } })).submittedAt,
    ).toBeNull();
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});

test("lesson navigation keeps each lesson's private notes separate", async ({ page }) => {
  const user = await createLearner(page);
  try {
    await page.request.post("/api/actions/enroll", {
      headers: { Origin: origin },
      data: { courseId: "python-foundations" },
    });
    await page.goto("/learn/python-foundations/python-foundations-1");
    await page.getByLabel("Your private notes").fill("My first lesson note");
    await page.getByLabel("Bookmark this lesson").check();
    await page.getByRole("button", { name: "Save notes" }).click();
    await expect(page.getByText("Saved successfully")).toBeVisible();
    await page.getByRole("link", { name: "Next lesson", exact: true }).click();
    await expect(page).toHaveURL(/python-foundations-2/);
    await expect(page.getByLabel("Your private notes")).toHaveValue("");
    await expect(page.getByLabel("Bookmark this lesson")).not.toBeChecked();
    await page.getByLabel("Your private notes").fill("My second lesson note");
    await page.getByRole("button", { name: "Save notes" }).click();
    await expect(page.getByText("Saved successfully")).toBeVisible();
    await page.getByRole("link", { name: "Previous", exact: true }).click();
    await expect(page.getByLabel("Your private notes")).toHaveValue("My first lesson note");
    await expect(page.getByLabel("Bookmark this lesson")).toBeChecked();
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});

test("catalog handles invalid pages and orders levels by difficulty", async ({ page }) => {
  const token = `audit-${Date.now()}`;
  const category = await db.category.findFirstOrThrow();
  try {
    for (const level of ["Advanced", "Intermediate", "Beginner"]) {
      await db.course.create({
        data: {
          title: `${token} ${level}`,
          slug: `${token}-${level.toLowerCase()}`,
          subtitle: "Catalog audit fixture",
          description: "Original catalog audit fixture for ordering and enrollment.",
          categoryId: category.id,
          level,
          durationMinutes: 30,
          published: true,
          modules: {
            create: [
              { title: "Empty first module", position: 0 },
              {
                title: "Learning module",
                position: 1,
                lessons: {
                  create: {
                    title: "First available lesson",
                    content: "Original test lesson content.",
                    position: 0,
                  },
                },
              },
            ],
          },
        },
      });
    }
    for (const invalid of ["1.5", "Infinity", "-1", "nope", "999999999999999999999"]) {
      const response = await page.goto(`/courses?q=${token}&page=${invalid}`);
      expect(response?.status()).toBe(200);
      await expect(page.locator(".course-card")).toHaveCount(3);
    }
    await page.goto(`/courses?q=${token}&sort=beginner`);
    await expect(page.locator(".course-card h3")).toHaveText([
      `${token} Beginner`,
      `${token} Intermediate`,
      `${token} Advanced`,
    ]);
    await page.goto(`/courses/${token}-beginner`);
    await expect(page.getByRole("link", { name: "Create an account to enroll" })).toBeVisible();
  } finally {
    await db.course.deleteMany({ where: { slug: { startsWith: token } } });
  }
});

async function inspectPages(page: Page, paths: string[], group: string) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await mkdir(`.local/page-audit/${group}`, { recursive: true });
  for (const path of paths) {
    await test.step(path, async () => {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator("body")).not.toContainText("Something went wrong");
      expect(new URL(page.url()).pathname, "Unexpected redirect").toBe(path.split("?")[0]);
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await expect
          .poll(
            () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
            { message: `${path} overflows at ${width}px` },
          )
          .toBe(true);
        await page.screenshot({
          path: `.local/page-audit/${group}/${path.replace(/[^a-z0-9]/gi, "-") || "home"}-${width}.png`,
          fullPage: true,
          animations: "disabled",
        });
      }
      expect(errors, `${path}: browser errors`).toEqual([]);
    });
  }
}

async function createLearner(page: Page) {
  const email = `page-audit-${Date.now()}@example.test`;
  const response = await page.request.post("/api/auth/sign-up/email", {
    headers: { Origin: origin },
    data: { name: "Page audit learner", email, password: "Page-audit-2026!" },
  });
  expect(response.ok()).toBe(true);
  await verifyAndSignIn(page.request, email, "Page-audit-2026!");
  return db.user.findUniqueOrThrow({ where: { email } });
}

test("public pages render on desktop and mobile without browser errors", async ({ page }) => {
  await inspectPages(
    page,
    [
      "/",
      "/about",
      "/pricing",
      "/contact",
      "/privacy",
      "/terms",
      "/cookie-policy",
      "/sign-in",
      "/sign-up",
      "/forgot-password",
      "/reset-password",
      "/courses",
      "/learning-paths",
      "/projects",
      "/practice",
      "/leaderboard",
    ],
    "public",
  );
});

test("every learner page renders on desktop and mobile", async ({ page }) => {
  const user = await createLearner(page);
  try {
    await db.profile.update({
      where: { userId: user.id },
      data: { publicProfile: true, onboardingComplete: true },
    });
    const enrolled = await page.request.post("/api/actions/enroll", {
      headers: { Origin: origin },
      data: { courseId: "python-foundations" },
    });
    expect(enrolled.ok()).toBe(true);
    const course = await db.course.findUniqueOrThrow({
      where: { id: "python-foundations" },
      include: { modules: { include: { lessons: true } } },
    });
    const subject = await db.gateSubject.findFirstOrThrow();
    const certificate = await db.certificate.create({
      data: { userId: user.id, courseId: course.id, studentName: "Page audit learner" },
    });
    await inspectPages(
      page,
      [
        "/onboarding",
        "/dashboard",
        "/my-learning",
        "/my-learning?tab=saved",
        "/my-learning?tab=completed",
        `/courses/${course.slug}`,
        `/learn/${course.slug}/${course.modules[0].lessons[0].id}`,
        "/projects/responsive-portfolio",
        "/gate",
        `/gate/subjects/${subject.slug}`,
        "/gate/pyq",
        "/gate/smart-practice",
        "/gate/daily-challenge",
        "/gate/mock-tests",
        "/gate/analytics",
        "/gate/mistakes",
        "/gate/bookmarks",
        "/gate/revision",
        "/gate/study-plan",
        "/achievements",
        "/certificates",
        `/certificate/${certificate.id}`,
        `/verify/${certificate.id}`,
        "/ai-tutor",
        "/notifications",
        "/settings",
        `/profile/${user.id}`,
      ],
      "learner",
    );
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});

test("all admin pages render on desktop and mobile", async ({ page }) => {
  const user = await createLearner(page);
  try {
    await db.user.update({ where: { id: user.id }, data: { role: "SUPER_ADMIN" } });
    await db.projectSubmission.create({
      data: {
        userId: user.id,
        projectId: (await db.project.findUniqueOrThrow({ where: { slug: "responsive-portfolio" } }))
          .id,
        submittedAt: new Date(),
        description: `Review queue regression: https://example.test/${"project-reference".repeat(12)}`,
      },
    });
    await db.review.create({
      data: {
        userId: user.id,
        courseId: "python-foundations",
        rating: 4,
        text: "Pending moderation fixture.",
      },
    });
    await inspectPages(
      page,
      [
        "/admin",
        "/admin/users",
        "/admin/courses",
        "/admin/courses/python-foundations",
        "/admin/gate",
        "/admin/gate/practice-3",
      ],
      "admin",
    );
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});

test("preferences, tutor history, notifications and study tasks persist", async ({ page }) => {
  const user = await createLearner(page);
  try {
    await page.goto("/settings");
    await page.getByLabel("Your name").fill("Updated audit learner");
    await page.getByLabel("Make my learning profile public").check();
    await page.getByLabel("Save tutor conversations to my account").check();
    await page.getByRole("button", { name: "Save preferences" }).click();
    await expect(page.getByText("Saved successfully")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Your name")).toHaveValue("Updated audit learner");
    await expect(page.getByLabel("Save tutor conversations to my account")).toBeChecked();
    await page.goto("/ai-tutor");
    await page.getByLabel("Your question").fill("How should I practice binary search?");
    await page.getByRole("button", { name: "Send question" }).click();
    await expect(page.locator(".chat-message.assistant")).toBeVisible();
    await page.reload();
    await page.getByLabel("Restore a saved conversation").selectOption({ index: 1 });
    await expect(page.locator(".chat-message.user")).toContainText("binary search");
    await page.goto("/settings");
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete saved conversations" }).click();
    await expect.poll(() => db.conversation.count({ where: { userId: user.id } })).toBe(0);
    await db.notification.create({
      data: { userId: user.id, title: "Audit learning update", href: "/gate" },
    });
    await page.goto("/notifications");
    await page.getByRole("button", { name: "Mark read" }).click();
    await expect(page.getByText("Read", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText("Read", { exact: true })).toBeVisible();
    await page.goto("/gate/study-plan");
    await page
      .getByLabel("Target exam date")
      .fill(new Date(Date.now() + 40 * 86400000).toISOString().slice(0, 10));
    await page.getByRole("button", { name: "Create 30-day plan" }).click();
    await expect(page.getByText("0/30 tasks completed")).toBeVisible();
    await page.getByRole("button", { name: "Mark done" }).first().click();
    await expect(page.getByText("1/30 tasks completed")).toBeVisible();
    await page.reload();
    await expect(page.getByText("1/30 tasks completed")).toBeVisible();
    await page.getByRole("button", { name: "Completed", exact: true }).click();
    await expect(page.getByText("0/30 tasks completed")).toBeVisible();
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});
