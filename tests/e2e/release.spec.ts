import { test, expect, chromium } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { db } from "../../server/db";
import { latestMail } from "./auth-helpers";

test("release journey retains learning and exact GATE results across browser closure and login", async () => {
  test.setTimeout(150000);
  // Synthetic accounts only; this check must never target a hosted/production origin.
  const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
  expect(["localhost", "127.0.0.1"]).toContain(new URL(origin).hostname);
  expect(process.env.EMAIL_TRANSPORT).toBe("local");
  expect(process.env.APP_ENV).not.toBe("production");
  const email = `release-acceptance-${randomUUID()}@example.test`;
  const password = `Release-${randomUUID()}!`;
  let browser = await chromium.launch({ channel: "chrome" });
  try {
    let context = await browser.newContext({
      baseURL: origin,
      viewport: { width: 390, height: 844 },
    });
    let page = await context.newPage();
    await page.goto("/sign-up");
    await page.getByLabel("Your name").fill("Release acceptance learner");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Create your account" }).click();
    await expect(page.getByText(/Account created. Check your email/)).toBeVisible();
    await page.goto(await latestMail(email, "Verify"));
    await expect(page.getByText("Email verified. You can now sign in.")).toBeVisible();
    await page.goto("/sign-in");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/dashboard/);
    await page.goto("/courses");
    await expect(page.locator("h1")).toBeVisible();
    await page.goto("/courses/python-foundations");
    await page.getByRole("button", { name: "Enroll for free" }).click();
    await expect(page).toHaveURL(/learn\/python-foundations/);
    await page.getByRole("button", { name: "Mark complete" }).click();
    await expect(page.getByRole("button", { name: /Completed/ })).toBeVisible();
    const learning = await context.request.get("/api/learning/python-foundations");
    expect(learning.status()).toBe(200);
    const progressBefore = (await learning.json()).progress;
    expect(progressBefore.done).toBe(1);
    await page.reload();
    await expect(page.getByRole("button", { name: /Completed/ })).toBeVisible();
    await page.goto("/gate");
    await expect(page.locator("h1")).toBeVisible();
    const start = await context.request.post("/api/actions/test-start", {
      headers: { Origin: origin },
      data: { testId: "demo-workflow" },
    });
    expect(start.status()).toBe(200);
    const id = (await start.json()).data.id;
    const answers = {
      "demo-cs-001": { answer: [0], timeSeconds: 8 },
      "demo-cs-018": { answer: 0, timeSeconds: 10 },
    };
    const save = await context.request.post("/api/actions/test-save", {
      headers: { Origin: origin },
      data: {
        id,
        answers,
        reviewIds: ["demo-cs-018"],
        visitedIds: Object.keys(answers),
        version: 0,
      },
    });
    expect(save.status()).toBe(200);
    const storage = await context.storageState();
    expect(storage.origins.every((item) => item.localStorage.length === 0)).toBe(true);
    await browser.close();
    browser = await chromium.launch({ channel: "chrome" });
    context = await browser.newContext({
      baseURL: origin,
      storageState: storage,
      viewport: { width: 390, height: 844 },
    });
    page = await context.newPage();
    await page.goto(`/gate/mock-tests/${id}`);
    await expect(page.getByText(/2 answered/)).toBeVisible();
    await expect(page.getByRole("timer")).not.toContainText("Starting");
    await page.getByRole("button", { name: "Finish test" }).click();
    await page.getByRole("button", { name: "Confirm submission" }).click();
    await expect(page).toHaveURL(new RegExp(`/gate/results/${id}$`));
    await expect(page.getByRole("heading", { name: "Subject breakdown" })).toBeVisible();
    const persisted = await db.gateTestAttempt.findUniqueOrThrow({ where: { id } });
    // Independent known demo outcomes: wrong one-mark MCQ (-1/3), correct NAT (+1).
    expect(persisted.score).toBeCloseTo(2 / 3);
    expect(persisted.answers).toEqual(answers);
    expect(persisted.submissionReason).toBe("MANUAL");
    const analyticsResponse = await context.request.get("/api/gate/analytics");
    expect(analyticsResponse.status()).toBe(200);
    const analytics = await analyticsResponse.json();
    expect(analytics.completedTests).toBe(1);
    expect(analytics.latestScore).toBeCloseTo(2 / 3);
    await page.goto("/gate/analytics");
    await expect(page.getByRole("heading", { name: "Subject accuracy" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const oldCookie = (await context.cookies())
      .map((cookie) => `${cookie.name}=${cookie.value}`)
      .join("; ");
    expect(
      (
        await context.request.post("/api/auth/sign-out", { headers: { Origin: origin }, data: {} })
      ).status(),
    ).toBe(200);
    expect(
      await (
        await context.request.get("/api/auth/get-session", { headers: { Cookie: oldCookie } })
      ).json(),
    ).toBeNull();
    await page.goto("/sign-in");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/dashboard/);
    const progressAfter = (
      await (await context.request.get("/api/learning/python-foundations")).json()
    ).progress;
    expect(progressAfter.done).toBe(progressBefore.done);
    expect(progressAfter.percent).toBe(progressBefore.percent);
    await page.goto(`/gate/results/${id}`);
    await expect(page.getByRole("heading", { name: "Subject breakdown" })).toBeVisible();
    expect(
      await db.xPTransaction.count({
        where: { userId: persisted.userId, event: "TEST", reference: id },
      }),
    ).toBe(1);
  } finally {
    await browser.close();
    await db.user.deleteMany({ where: { email } });
  }
});
