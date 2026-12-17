import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db } from "../../server/db";
import { seedInteractivePython } from "../../server/interactive-seed";
import { bookingSolution, vanSolution } from "../fixtures/interactive-solutions";

if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error("Isolated database required");
const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3003";
const id = `interactive-browser-${randomUUID()}`;
const lessonId = "python-control-flow-loops";
test.afterAll(async () => {
  await db.auditLog.deleteMany({ where: { userId: id } });
  await db.user.deleteMany({ where: { id } });
  await db.$disconnect();
});
test("real Python lesson: preview, trace keyboard, saved code, grading, tutor and mobile", async ({
  page,
  browser,
}) => {
  test.setTimeout(240000);
  await seedInteractivePython();
  const password = "Interactive-Test-2026!";
  const email = `${id}@example.test`;
  await db.user.create({
    data: {
      id,
      name: "Interactive reviewer",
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
      enrollments: { create: { courseId: "python-foundations" } },
    },
  });
  const anon = await browser.newContext();
  expect(
    (await anon.request.get(`${origin}/api/learning/interactive?lessonId=${lessonId}`)).status(),
  ).toBe(401);
  await anon.close();
  const login = await page.request.post(`${origin}/api/auth/sign-in/email`, {
    headers: { Origin: origin },
    data: { email, password },
  });
  expect(login.ok()).toBe(true);
  await page.goto(`/learn/python-foundations/${lessonId}`);
  const engine = page.getByRole("region", { name: "Interactive learning lesson" });
  await expect(engine.getByText("Unpublished preview.")).toBeVisible();
  const trace = engine.getByRole("region", { name: "Watch capacity change" });
  const next = trace.getByRole("button", { name: "Next step" });
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(trace.getByText(/Current line 2/)).toBeVisible();
  await page.keyboard.press("Space");
  await expect(trace.getByText(/Current line 3/)).toBeVisible();
  await trace.getByRole("button", { name: "Reset trace" }).click();
  await expect(trace.getByText(/Current line 1/)).toBeVisible();
  const guided = engine.getByRole("region", { name: "Build the booking desk" });
  const editor = guided.getByRole("textbox", { name: "Source code" });
  await editor.fill(bookingSolution);
  await page.keyboard.press("Control+s");
  await expect(guided.getByRole("status")).toContainText("Draft saved");
  await page.reload();
  await expect(editor).toContainText("0 < seats <= remaining");
  await editor.focus();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Tab");
  await expect(editor).not.toBeFocused();
  await guided.getByRole("button", { name: "Run example" }).click();
  await expect(guided.getByText("Example run · SUCCEEDED")).toBeVisible();
  await guided.getByRole("button", { name: "Next hint (0/3)" }).click();
  await expect(guided.getByText(/Which values describe a valid request/)).toBeVisible();
  await expect(guided.getByText(/Only the accepted branch/)).toHaveCount(0);
  await guided.getByRole("button", { name: "Check checkpoint" }).click();
  await expect(guided.getByRole("status")).toContainText("All public and hidden cases passed", {
    timeout: 45000,
  });
  await expect(guided.getByText("Pass: Hidden case 1", { exact: true })).toBeVisible();
  const prediction = engine.getByRole("region", { name: "Predict before running" });
  await prediction.getByLabel("Predicted output").fill("3\n2\n0");
  await prediction.getByRole("button", { name: "Check checkpoint" }).click();
  await expect(prediction.getByRole("status")).toContainText("passed");
  for (const [title, source] of [
    ["Repair an exact-fit rejection", bookingSolution],
    ["Transfer: fill a delivery van", vanSolution],
  ]) {
    const section = engine.getByRole("region", { name: title });
    await section.getByRole("textbox", { name: "Source code" }).fill(source);
    await section.getByRole("button", { name: "Check checkpoint" }).click();
    await expect(section.getByRole("status")).toContainText("All public and hidden cases passed", {
      timeout: 45000,
    });
  }
  const concept = engine.getByRole("region", { name: "Explain the invariant" });
  await concept
    .getByLabel("Remaining capacity equals initial capacity minus accepted seats.")
    .check();
  await concept.getByRole("button", { name: "Check checkpoint" }).click();
  await expect(engine.getByText(/5\/5 checkpoints mastered/)).toBeVisible();
  expect(await db.xPTransaction.count({ where: { userId: id } })).toBe(0);
  const coach = engine.getByRole("region", { name: "Optional learning coach" });
  await coach.getByLabel("Your question").fill("Why does exact capacity fit?");
  await coach.getByRole("button", { name: "Ask for hint 1" }).click();
  await expect(coach.getByRole("status")).toContainText("Approved hints");
  const response = await page.request.get(`/api/learning/interactive?lessonId=${lessonId}`);
  expect(await response.text()).not.toMatch(/acceptedAnswers|referenceSolution|Exact boundary/);
  await page.reload();
  await expect(engine.getByText(/5\/5 checkpoints mastered/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await next.scrollIntoViewIfNeeded();
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(trace.getByText(/Current line 2/)).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
  await page.screenshot({ path: ".local/interactive-browser/mobile.png", fullPage: true });
  await trace.scrollIntoViewIfNeeded();
  await page.screenshot({ path: ".local/interactive-browser/mobile-trace.png" });
  await guided.scrollIntoViewIfNeeded();
  await page.screenshot({ path: ".local/interactive-browser/mobile-challenge.png" });
  // Exercise release gate in disposable data, then return the content to draft.
  for (const status of ["REVIEW", "PUBLISHED"]) {
    const result = await page.request.post("/api/actions/admin-interactive-status", {
      headers: { Origin: origin },
      data: { lessonId, status },
    });
    expect(result.ok(), await result.text()).toBe(true);
  }
  await page.reload();
  await expect(engine.getByText(/0\/5 checkpoints mastered/)).toBeVisible();
  const reset = await page.request.post("/api/actions/admin-interactive-status", {
    headers: { Origin: origin },
    data: { lessonId, status: "DRAFT" },
  });
  expect(reset.ok()).toBe(true);
});
