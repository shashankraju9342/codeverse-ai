import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { db } from "../../server/db";
import { verifyAndSignIn } from "./auth-helpers";
test.setTimeout(120000);
let email = "";
test.beforeEach(async ({ page }) => {
  email = `gate-browser-${randomUUID()}@example.test`;
  const r = await page.request.post("/api/auth/sign-up/email", {
    headers: { Origin: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000" },
    data: { name: "GATE Browser", email, password: "Gate-Browser-2026!" },
  });
  expect(r.ok()).toBe(true);
  await verifyAndSignIn(page.request, email, "Gate-Browser-2026!");
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  await db.profile.upsert({
    where: { userId: user.id },
    create: { userId: user.id, onboardingComplete: true, goals: ["GATE"] },
    update: { onboardingComplete: true },
  });
});
test.afterEach(async () => {
  await db.user.deleteMany({ where: { email } });
});
async function start(page: Page, testId = "demo-workflow") {
  const r = await page.request.post("/api/actions/test-start", {
    headers: { Origin: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000" },
    data: { testId },
  });
  expect(r.ok()).toBe(true);
  const json = await r.json();
  expect(Object.keys(json.data)).toEqual(["id"]);
  await page.goto(`/gate/mock-tests/${json.data.id}`);
  await expect(page.getByRole("timer")).not.toContainText("Starting");
  return json.data.id as string;
}

test("exam start waits for hydration when scripts arrive slowly", async ({ page }) => {
  let release!: () => void;
  const scriptsReady = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/_next\/static\/chunks\/.*\.js(?:\?|$)/, async (route) => {
    await scriptsReady;
    await route.continue();
  });
  try {
    await page.goto("/gate/mock-tests", { waitUntil: "domcontentloaded" });
    const button = page
      .locator(".card")
      .filter({ has: page.getByRole("heading", { name: "CS Diagnostic", exact: true }) })
      .getByRole("button", { name: "Start or resume test" });
    await expect(button).toBeDisabled();
    release();
    await expect(button).toBeEnabled();
    await button.click();
    await expect(page).toHaveURL(/mock-tests\/.+/);
  } finally {
    release();
  }
});
test("practice, saved notes, mistake repair, filters and adaptive recommendations persist", async ({
  page,
}) => {
  await page.goto("/gate/pyq?question=demo-cs-001");
  await expect(page.getByText("DEMO", { exact: true })).toBeVisible();
  await page.getByRole("radio").nth(0).check();
  await page.getByRole("button", { name: "Check my answer" }).click();
  await expect(page.getByText("A useful mistake to learn from.")).toBeVisible();
  await page.getByRole("button", { name: "Bookmark question", exact: true }).click();
  await expect(page.getByRole("button", { name: "Bookmarked", exact: true })).toBeVisible();
  await page.goto("/gate/bookmarks");
  await page.getByLabel("Private note").fill("Use the original value as the denominator.");
  await page.getByRole("button", { name: "Save note", exact: true }).click();
  await expect(page.getByText("Saved successfully")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Private note")).toHaveValue(
    "Use the original value as the denominator.",
  );
  await page.getByRole("link", { name: "Practice this question" }).click();
  await expect(page).toHaveURL(/question=demo-cs-001/);
  await page.getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Check my answer" }).click();
  await expect(page.getByText("You’ve got it.")).toBeVisible();
  await page.goto("/gate/mistakes");
  await page
    .getByLabel("What did you learn?")
    .fill("Divide the increase by the original 80, not the new 100.");
  await page.getByLabel("I understand this now").check();
  await page.getByRole("button", { name: "Save reflection" }).click();
  await expect(page.getByText("Understood", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("I understand this now")).toBeChecked();
  await page.goto("/gate/pyq?source=DEMO&type=MCQ");
  await page.getByRole("link", { name: "Next page", exact: true }).click();
  await expect(page).toHaveURL(/source=DEMO/);
  await expect(page).toHaveURL(/type=MCQ/);
  await expect(page.getByText("Page 2 · 25 matching questions")).toBeVisible();
  await page.goto("/gate/smart-practice?topic=quantitative-aptitude&count=5");
  await expect(page.getByText(/Why this question:/)).toBeVisible();
  await page.goto("/gate/analytics");
  await expect(page.getByRole("heading", { name: "Topic mastery & revision" })).toBeVisible();
  await page.goto("/gate/revision");
  await expect(page.getByText("Quantitative Aptitude", { exact: true })).toBeVisible();
  await page.goto("/gate/bookmarks");
  await page.getByRole("button", { name: "Remove bookmark" }).click();
  await expect(page.getByText("Nothing saved just yet.")).toBeVisible();
});
test("mock palette, flags, clear, signed NAT, resume and result accounting", async ({ page }) => {
  const id = await start(page);
  await expect(
    page.getByRole("button", { name: "Question 2, not visited", exact: true }),
  ).toBeVisible();
  await page.getByRole("radio").nth(0).check();
  await page.getByRole("button", { name: "Mark & next" }).click();
  await expect(
    page.getByRole("button", { name: "Question 1, answered, marked for review", exact: true }),
  ).toBeVisible();
  await page.getByRole("checkbox").nth(0).check();
  await page.getByRole("button", { name: "Save & next", exact: true }).click();
  await page.getByLabel("Numerical answer").fill("0");
  await page.getByRole("button", { name: "Save & next", exact: true }).click();
  await page.getByLabel("Numerical answer").fill("-2");
  await page.getByRole("button", { name: "Save & next", exact: true }).click();
  await page.getByLabel("Numerical answer").fill("0.5");
  await page.getByRole("button", { name: "Save & next", exact: true }).click();
  await page
    .getByRole("button", { name: "Question 1, answered, marked for review", exact: true })
    .click();
  await page.getByRole("button", { name: "Remove review mark" }).click();
  await page.getByRole("button", { name: "Clear response" }).click();
  await expect(
    page.getByRole("button", { name: "Question 1, not answered", exact: true }),
  ).toBeVisible();
  await page.getByRole("radio").nth(0).check();
  await expect(page.getByText("All answers saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("radio").nth(0)).toBeChecked();
  await expect(
    page.getByRole("button", { name: "Question 3, answered", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Question 4, answered", exact: true }).click();
  await expect(page.getByLabel("Numerical answer")).toHaveValue("-2");
  await page.screenshot({ path: ".local/screenshots/gate-exam-desktop.png", fullPage: true });
  await page.getByRole("button", { name: "Finish test" }).click();
  await page.getByRole("button", { name: "Confirm submission" }).click();
  await expect(page).toHaveURL(`/gate/results/${id}`);
  await expect(page.getByRole("heading", { name: "Where the marks went" })).toBeVisible();
  await expect(
    page.getByText("3.00 earned − 0.33 negative marking = 2.67 net marks."),
  ).toBeVisible();
  await expect(page.getByText("3 correct · 2 incorrect")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Topic analysis & next steps" })).toBeVisible();
  const attempt = await db.gateTestAttempt.findUniqueOrThrow({ where: { id } });
  expect(attempt.score).toBeCloseTo(3 - 1 / 3);
  expect(attempt.visitedIds).toHaveLength(6);
  await page.screenshot({ path: ".local/screenshots/gate-results-desktop.png", fullPage: true });
});
test("deadline automatically submits saved zero NAT and blocks further writes", async ({
  page,
}) => {
  const id = await start(page, "demo-timer");
  await page.getByRole("button", { name: "Question 3, not visited", exact: true }).click();
  await page.getByLabel("Numerical answer").fill("0");
  await expect(page.getByText("All answers saved", { exact: true })).toBeVisible();
  await db.gateTestAttempt.update({
    where: { id },
    data: { expiresAt: new Date(Date.now() + 2000) },
  });
  await page.reload();
  await expect(page).toHaveURL(`/gate/results/${id}`, { timeout: 15000 });
  const attempt = await db.gateTestAttempt.findUniqueOrThrow({ where: { id } });
  expect(attempt.score).toBe(1);
  const r = await page.request.post("/api/actions/test-save", {
    headers: { Origin: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000" },
    data: { id, version: attempt.version, answers: {}, reviewIds: [], visitedIds: [] },
  });
  expect(r.status()).toBe(409);
});
test("a failed autosave can be retried without losing the answer", async ({ page }) => {
  await start(page);
  await expect(page.getByText("All answers saved", { exact: true })).toBeVisible();
  await page.route("**/api/actions/test-save", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: "Simulated connection failure" }),
    }),
  );
  await page.getByRole("radio").nth(1).check();
  await expect(
    page.getByRole("alert").filter({ hasText: "Simulated connection failure" }),
  ).toBeVisible();
  await page.unroute("**/api/actions/test-save");
  await page.getByRole("button", { name: "Retry save" }).click();
  await expect(page.getByText("All answers saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("radio").nth(1)).toBeChecked();
});
test("stale tab cannot overwrite newer saved answers", async ({ page }) => {
  const id = await start(page);
  await expect(page.getByText("All answers saved", { exact: true })).toBeVisible();
  const a = await db.gateTestAttempt.findUniqueOrThrow({ where: { id } });
  const r = await page.request.post("/api/actions/test-save", {
    headers: { Origin: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000" },
    data: {
      id,
      version: a.version,
      answers: { "demo-cs-001": { answer: [1], timeSeconds: 1 } },
      reviewIds: [],
      visitedIds: ["demo-cs-001"],
    },
  });
  expect(r.ok()).toBe(true);
  await page.getByRole("radio").nth(0).check();
  await expect(page.getByRole("alert").filter({ hasText: "another tab" })).toBeVisible();
  await page.getByRole("button", { name: "Reload saved attempt" }).click();
  await expect(page.getByRole("radio").nth(1)).toBeChecked();
});
test("65-question palette is usable at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page, "demo-full-cs");
  await expect(page.locator(".question-palette button")).toHaveCount(65);
  await page.getByRole("button", { name: "Question 65, not visited", exact: true }).click();
  await expect(page.getByText("Question 65 · NAT", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: ".local/screenshots/gate-exam-mobile.png", fullPage: true });
});
