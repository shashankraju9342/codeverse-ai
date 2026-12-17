import { test, expect, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db } from "../../server/db";
if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error("Isolated database required.");
const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3002";
const ids: string[] = [];
async function signIn(request: APIRequestContext, role: "STUDENT" | "ADMIN" = "STUDENT") {
  const id = "dsa-browser-" + randomUUID(),
    password = "DSA-Verification-2026!",
    email = `${id}@example.test`;
  ids.push(id);
  await db.user.create({
    data: {
      id,
      email,
      name: "DSA browser fixture",
      emailVerified: true,
      role,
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
  const response = await request.post(`${origin}/api/auth/sign-in/email`, {
    headers: { Origin: origin },
    data: { email, password },
  });
  expect(response.ok(), await response.text()).toBe(true);
  return id;
}
async function action(request: APIRequestContext, name: string, data: unknown) {
  const response = await request.post(`/api/actions/${name}`, {
    headers: { Origin: origin },
    data,
  });
  expect(response.ok(), await response.text()).toBe(true);
  return (await response.json()).data;
}
test.afterAll(async () => {
  await db.auditLog.deleteMany({ where: { userId: { in: ids } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});
test("DSA lesson navigation, private keys, quizzes, required review and project on desktop/mobile", async ({
  page,
  browser,
}) => {
  test.setTimeout(240000);
  const userId = await signIn(page.request);
  await action(page.request, "enroll", { courseId: "data-structures" });
  const response = await page.request.get("/api/learning/data-structures");
  expect(response.ok()).toBe(true);
  const payload = await response.json();
  expect(JSON.stringify(payload)).not.toMatch(/acceptedAnswers|answerKey|referenceSolution/);
  const currentModule = payload.course.modules.find(
    (m: { id: string }) => m.id === "dsa-array-search",
  );
  expect(currentModule.lessons.map((l: { id: string }) => l.id)).toEqual([
    "dsa-array-search-contracts",
    "dsa-array-search-linear",
    "dsa-array-search-checkpoint",
    "dsa-array-search-binary",
    "dsa-array-search-testing",
    "dsa-array-search-assessment",
  ]);
  await page.goto("/learn/data-structures/dsa-array-search-contracts");
  await expect(
    page.getByRole("heading", { name: "Array contracts and safe boundaries" }),
  ).toBeVisible();
  await page.getByText("Module objectives and prerequisites", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Module outcomes" })).toBeVisible();
  const exercise = page.getByRole("region", { name: "Separate positions from values" });
  await exercise.getByLabel("Your response").fill("6");
  await exercise.getByRole("button", { name: "Check response" }).click();
  await expect(exercise.getByRole("status")).toContainText("FAILED");
  await exercise.getByLabel("Your response").fill("0");
  await exercise.getByRole("button", { name: "Check response" }).click();
  await expect(exercise.getByRole("status")).toContainText("PASSED");
  await page.getByRole("link", { name: "Next lesson", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Linear search and loop invariants" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Previous", exact: true }).click();
  await expect(exercise.getByRole("status")).toContainText("PASSED");
  for (const id of ["dsa-array-search-checkpoint", "dsa-array-search-assessment"]) {
    const quiz = await db.quiz.findUniqueOrThrow({
      where: { id },
      include: { questions: { orderBy: { position: "asc" } } },
    });
    await page.goto(`/learn/data-structures/${id}`);
    for (const [i, q] of quiz.questions.entries()) {
      const group = page.locator("fieldset").nth(i);
      if (q.options.length) await group.getByRole("radio").nth(q.correct).check();
      else await group.getByLabel("Your answer").fill((q.answerKey as string[])[0]);
    }
    await page.getByRole("button", { name: /submit/i }).click();
    await expect(page.getByText(/100%/).first()).toBeVisible();
  }
  await page.goto("/learn/data-structures/dsa-array-search-testing");
  const reviewed = page.getByRole("region", { name: "Submit boundary-test evidence" });
  await reviewed
    .getByLabel("Solution editor")
    .fill("// Synthetic browser fixture: test the review workflow only.");
  await reviewed.getByRole("button", { name: "Submit for review" }).click();
  await expect(reviewed.getByRole("status")).toContainText("PENDING REVIEW");
  const denied = await page.request.post("/api/actions/admin-exercise-review", {
    headers: { Origin: origin },
    data: {},
  });
  expect(denied.status()).toBe(403);
  await page.getByRole("link", { name: "Search Contract Explorer", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Search Contract Explorer", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Contract and validation: 20 points/)).toBeVisible();
  await action(page.request, "project", {
    projectId: "dsa-search-contract-explorer",
    milestones: [0, 1, 2, 3],
    githubUrl: "https://example.test/repository",
    liveUrl: "",
    description: "Synthetic browser evidence for project submission persistence and review.",
    submit: true,
  });
  await page.reload();
  await expect(page.getByText("Awaiting review", { exact: true })).toBeVisible();
  const context = await browser.newContext({ baseURL: origin });
  try {
    const admin = await context.newPage();
    await signIn(admin.request, "ADMIN");
    await admin.goto("/admin/learning-reviews");
    await expect(admin.getByText("Reviewer reference", { exact: true })).toBeVisible();
    const saved = await db.projectSubmission.findUniqueOrThrow({
      where: { userId_projectId: { userId, projectId: "dsa-search-contract-explorer" } },
    });
    await action(admin.request, "admin-project", {
      id: saved.id,
      approved: true,
      feedback: "Synthetic browser approval verifies persistence; not real learner grading.",
    });
    const coding = await db.exerciseSubmission.findFirstOrThrow({
      where: { userId, exerciseId: "dsa-array-search-testing-exercise-2" },
    });
    await action(admin.request, "admin-exercise-review", {
      id: coding.id,
      passed: true,
      feedback: "Synthetic browser fixture accepted to verify independent review.",
    });
  } finally {
    await context.close();
  }
  await page.reload();
  await expect(page.getByText("Approved", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: ".local/dsa-browser/project-mobile.png", fullPage: true });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
  await page.goto("/learn/data-structures/dsa-array-search-testing");
  await expect(
    page.getByRole("region", { name: "Submit boundary-test evidence" }).getByRole("status"),
  ).toContainText("PASSED");
  await page.screenshot({ path: ".local/dsa-browser/lesson-mobile.png", fullPage: true });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
  await page.goto("/courses/data-structures");
  await expect(page.getByText(/New modules can lower this percentage/)).toBeVisible();
  expect(await db.certificate.count({ where: { userId } })).toBe(0);
});
