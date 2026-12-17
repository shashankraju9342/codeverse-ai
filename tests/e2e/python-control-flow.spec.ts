import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db } from "../../server/db";

if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error("Isolated database required.");
const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3002";
const ids: string[] = [];
test.afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});

test("Python module navigation, private keys, saved work, assessment and project on desktop/mobile", async ({
  page,
}) => {
  test.setTimeout(240000);
  const id = "python-browser-" + randomUUID(),
    password = "Python-Verification-2026!",
    email = `${id}@example.test`;
  ids.push(id);
  await db.user.create({
    data: {
      id,
      email,
      name: "Python browser fixture",
      emailVerified: true,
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
  const login = await page.request.post(`${origin}/api/auth/sign-in/email`, {
    headers: { Origin: origin },
    data: { email, password },
  });
  expect(login.ok(), await login.text()).toBe(true);
  const enrolled = await page.request.post("/api/actions/enroll", {
    headers: { Origin: origin },
    data: { courseId: "python-foundations" },
  });
  expect(enrolled.ok()).toBe(true);
  const response = await page.request.get("/api/learning/python-foundations");
  expect(response.ok()).toBe(true);
  const payload = await response.json();
  expect(JSON.stringify(payload)).not.toMatch(/acceptedAnswers|answerKey|referenceSolution/);
  expect(
    payload.course.modules
      .find((m: { id: string }) => m.id === "python-control-flow")
      .lessons.map((l: { id: string }) => l.id),
  ).toEqual([
    "python-control-flow-loops",
    "python-control-flow-functions",
    "python-control-flow-design",
    "python-control-flow-testing",
    "python-control-flow-assessment",
  ]);
  await page.goto("/courses/python-foundations");
  await expect(
    page.getByText("Python Control Flow, Functions, and Testing", { exact: true }).first(),
  ).toBeVisible();
  await page.goto("/learn/python-foundations/python-control-flow-loops");
  await expect(
    page.getByRole("heading", { name: "Loops and Program State", exact: true }),
  ).toBeVisible();
  const trace = page.getByRole("region", { name: "Trace a request queue" });
  await trace.getByLabel("Your response").fill("3,0,0,0");
  await trace.getByRole("button", { name: "Check response" }).click();
  await expect(trace.getByRole("status")).toContainText("FAILED");
  await trace.getByLabel("Your response").fill("3,3,3,0");
  await trace.getByRole("button", { name: "Check response" }).click();
  await expect(trace.getByRole("status")).toContainText("PASSED");
  await page.getByRole("link", { name: "Next lesson", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Functions and Contracts", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Previous", exact: true }).click();
  await expect(trace.getByRole("status")).toContainText("PASSED");
  const code = page.getByRole("region", { name: "Implement ordered count processing" });
  await code
    .getByLabel("Solution editor")
    .fill("# Synthetic browser fixture: verifies review workflow only.");
  await code.getByRole("button", { name: "Submit for review" }).click();
  await expect(code.getByRole("status")).toContainText("PENDING REVIEW");
  await page.reload();
  await expect(code.getByRole("status")).toContainText("PENDING REVIEW");
  const denied = await page.request.post("/api/actions/admin-exercise-review", {
    headers: { Origin: origin },
    data: {},
  });
  expect(denied.status()).toBe(403);

  await page.goto("/learn/python-foundations/python-control-flow-assessment");
  const answers = ["3", "0", 0, 1, "None", 2, 1, "0", 2, 0, "0", 1];
  for (const [i, answer] of answers.entries()) {
    const group = page.locator("fieldset").nth(i);
    if (typeof answer === "number") await group.getByRole("radio").nth(answer).check();
    else await group.getByLabel("Your answer").fill(answer);
  }
  await page.getByRole("button", { name: /submit/i }).click();
  await expect(page.getByText(/100%/).first()).toBeVisible();
  await page.goto("/projects/python-workshop-cli-v2");
  await expect(
    page.getByRole("heading", { name: "Workshop Booking CLI v2", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Correctness: 40%/)).toBeVisible();
  await expect(page.getByText(/There is no browser pytest runner/)).toBeVisible();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      "/projects/python-workshop-cli-v2",
      "/learn/python-foundations/python-control-flow-testing",
    ]) {
      await page.goto(path);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      ).toBe(true);
      await page.screenshot({
        path: `.local/python-control-flow-browser/${width}-${path.includes("projects") ? "project" : "lesson"}.png`,
        fullPage: true,
      });
    }
  }
});
