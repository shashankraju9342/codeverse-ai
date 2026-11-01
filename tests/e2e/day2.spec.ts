import { test, expect, chromium } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { db } from "../../server/db";
import { latestMail, verifyAndSignIn } from "./auth-helpers";

const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const password = "Day-Two-Browser-2026!";
test.setTimeout(120000);
test("verification resend and invalid-link recovery interfaces work", async ({ page }) => {
  const email = `resend-browser-${randomUUID()}@example.test`;
  try {
    expect(
      (
        await page.request.post("/api/auth/sign-up/email", {
          headers: { Origin: origin },
          data: { name: "Resend learner", email, password },
        })
      ).ok(),
    ).toBe(true);
    await page.goto("/api/auth/verify-email?token=invalid");
    await expect(
      page.getByText(/verification link is invalid, expired or already used/),
    ).toBeVisible();
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Resend verification email" }).click();
    await expect(page.getByText(/If this account needs verification/)).toBeVisible();
    const link = await latestMail(email, "Verify");
    await page.goto(link);
    await expect(page.getByText("Email verified. You can now sign in.")).toBeVisible();
    await page.goto(link);
    await expect(
      page.getByText(/verification link is invalid, expired or already used/),
    ).toBeVisible();
    await page.goto("/reset-password?error=INVALID_TOKEN");
    await expect(page.getByText(/This reset link is invalid or expired/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Reset password", exact: true })).toBeDisabled();
  } finally {
    await db.user.deleteMany({ where: { email } });
  }
});
test("browser process closes, resumes before deadline, then receives worker-scored results after expiry", async () => {
  const email = `closed-browser-${randomUUID()}@example.test`;
  let worker: ChildProcess | undefined;
  let browser = await chromium.launch({ channel: "chrome" });
  try {
    let context = await browser.newContext({ baseURL: origin });
    expect(
      (
        await context.request.post("/api/auth/sign-up/email", {
          headers: { Origin: origin },
          data: { name: "Closed browser", email, password },
        })
      ).ok(),
    ).toBe(true);
    await verifyAndSignIn(context.request, email, password);
    const start = await context.request.post("/api/actions/test-start", {
      headers: { Origin: origin },
      data: { testId: "demo-workflow" },
    });
    const id = (await start.json()).data.id;
    const answers = {
      "demo-cs-018": { answer: 0, timeSeconds: 10 },
      "demo-cs-001": { answer: [0], timeSeconds: 8 },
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
    expect(save.ok()).toBe(true);
    const state = await context.storageState();
    expect(state.origins.every((item) => item.localStorage.length === 0)).toBe(true);
    expect(
      state.cookies.some((cookie) => cookie.httpOnly && cookie.expires > Date.now() / 1000),
    ).toBe(true);
    await browser.close();
    browser = await chromium.launch({ channel: "chrome" });
    context = await browser.newContext({ baseURL: origin, storageState: state });
    let page = await context.newPage();
    await page.goto(`/gate/mock-tests/${id}`);
    await expect(page.getByText(/2 answered/)).toBeVisible();
    expect((await db.gateTestAttempt.findUniqueOrThrow({ where: { id } })).answers).toEqual(
      answers,
    );
    await browser.close();
    // Control only this synthetic deadline; no real-time waiting or production clock override.
    await db.gateTestAttempt.update({
      where: { id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const beforeRuns =
      (await db.maintenanceJob.findUnique({ where: { id: "gate-expiration" } }))?.runs ?? 0;
    worker = spawn(
      process.execPath,
      ["node_modules/tsx/dist/cli.mjs", "scripts/expiration-worker.ts"],
      {
        env: { ...process.env, EXPIRATION_INTERVAL_MS: "1000" },
        stdio: "ignore",
      },
    );
    await expect
      .poll(async () =>
        Boolean((await db.gateTestAttempt.findUniqueOrThrow({ where: { id } })).submittedAt),
      )
      .toBe(true);
    await expect
      .poll(
        async () =>
          (await db.maintenanceJob.findUniqueOrThrow({ where: { id: "gate-expiration" } })).runs,
      )
      .toBeGreaterThan(beforeRuns + 1);
    const result = await db.gateTestAttempt.findUniqueOrThrow({ where: { id } });
    expect(result.score).toBeCloseTo(1 - 1 / 3);
    expect(result.submissionReason).toBe("EXPIRED");
    browser = await chromium.launch({ channel: "chrome" });
    context = await browser.newContext({ baseURL: origin, storageState: state });
    page = await context.newPage();
    await page.goto(`/gate/mock-tests/${id}`);
    await expect(page).toHaveURL(new RegExp(`/gate/results/${id}$`));
    await expect(page.getByRole("heading", { name: "Subject breakdown" })).toBeVisible();
    const late = await context.request.post("/api/actions/test-save", {
      headers: { Origin: origin },
      data: { id, answers: {}, reviewIds: [], visitedIds: [], version: 1 },
    });
    expect(late.status()).toBe(409);
    await context.request.post("/api/actions/test-submit", {
      headers: { Origin: origin },
      data: { id },
    });
    expect(
      await db.xPTransaction.count({
        where: { userId: result.userId, event: "TEST", reference: id },
      }),
    ).toBe(1);
  } finally {
    if (worker?.pid) {
      if (process.platform === "win32")
        spawnSync("taskkill", ["/PID", String(worker.pid), "/T", "/F"], { stdio: "ignore" });
      else worker.kill("SIGTERM");
    }
    await browser.close();
    await db.user.deleteMany({ where: { email } });
  }
});

test("server denies foreign attempts and private profiles and all privileged actions", async ({
  browser,
}) => {
  const emails = [`owner-${randomUUID()}@example.test`, `other-${randomUUID()}@example.test`];
  const contexts = await Promise.all(emails.map(() => browser.newContext({ baseURL: origin })));
  try {
    for (const [index, email] of emails.entries()) {
      expect(
        (
          await contexts[index].request.post("/api/auth/sign-up/email", {
            headers: { Origin: origin },
            data: { name: "Permission learner", email, password },
          })
        ).ok(),
      ).toBe(true);
      await verifyAndSignIn(contexts[index].request, email, password);
    }
    const [owner, other] = await Promise.all(
      emails.map((email) => db.user.findUniqueOrThrow({ where: { email } })),
    );
    const ownerRequest = contexts[0].request;
    const attack = (action: string, data: object) =>
      contexts[1].request.post(`/api/actions/${action}`, { headers: { Origin: origin }, data });
    const start = await ownerRequest.post("/api/actions/test-start", {
      headers: { Origin: origin },
      data: { testId: "demo-workflow" },
    });
    const id = (await start.json()).data.id;
    expect(
      (
        await attack("test-save", { id, answers: {}, reviewIds: [], visitedIds: [], version: 0 })
      ).status(),
    ).toBe(404);
    expect((await attack("test-submit", { id })).status()).toBe(404);
    const page = await contexts[1].newPage();
    for (const path of [`/gate/mock-tests/${id}`, `/gate/results/${id}`, `/profile/${owner.id}`]) {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { name: "This page is outside our orbit." }),
      ).toBeVisible();
    }
    for (const action of [
      "admin-import-preview",
      "admin-import",
      "admin-question-save",
      "admin-quiz",
      "admin-report",
      "admin-publish",
      "admin-course",
      "admin-lesson",
      "admin-module",
      "admin-test",
      "admin-question-status",
      "admin-role",
      "admin-review",
      "admin-project",
    ])
      expect((await attack(action, {})).status(), action).toBe(403);
    expect(
      (
        await attack("profile", {
          userId: owner.id,
          name: "Own updated name",
          goals: [],
          experience: "Beginner",
          dailyMinutes: 30,
        })
      ).ok(),
    ).toBe(true);
    expect((await db.user.findUniqueOrThrow({ where: { id: owner.id } })).name).toBe(
      "Permission learner",
    );
    expect((await db.user.findUniqueOrThrow({ where: { id: other.id } })).name).toBe(
      "Own updated name",
    );
    expect(
      (await attack("enroll", { userId: owner.id, courseId: "python-foundations" })).ok(),
    ).toBe(true);
    expect(
      (
        await attack("complete-lesson", { userId: owner.id, lessonId: "python-foundations-1" })
      ).ok(),
    ).toBe(true);
    expect(await db.enrollment.count({ where: { userId: owner.id } })).toBe(0);
    expect(await db.lessonProgress.count({ where: { userId: owner.id } })).toBe(0);
    expect(await db.lessonProgress.count({ where: { userId: other.id } })).toBe(1);
    await db.session.updateMany({ where: { userId: other.id }, data: { expiresAt: new Date(0) } });
    expect((await attack("enroll", { courseId: "python-foundations" })).status()).toBe(401);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await db.user.deleteMany({ where: { email: { in: emails } } });
  }
});
