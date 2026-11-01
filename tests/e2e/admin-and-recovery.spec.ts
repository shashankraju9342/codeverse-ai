import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db } from "../../server/db";
import { latestMail, verifyAndSignIn } from "./auth-helpers";

test("administrator validates an import, verifies an edit and creates a test", async ({ page }) => {
  test.setTimeout(120000);
  const token = Date.now().toString();
  const adminId = `admin-browser-${randomUUID()}`;
  const adminEmail = `${adminId}@example.test`;
  const adminPassword = `Fixture-${randomUUID()}!`;
  await db.user.create({
    data: {
      id: adminId,
      name: "Disposable admin",
      email: adminEmail,
      emailVerified: true,
      role: "SUPER_ADMIN",
      profile: { create: { onboardingComplete: true } },
      accounts: {
        create: {
          id: randomUUID(),
          accountId: adminId,
          providerId: "credential",
          password: await hashPassword(adminPassword),
        },
      },
    },
  });
  const text = `Original QA practice ${token}: how many edges are in a tree with 4 vertices?`;
  const row = {
    topicId: "trees",
    type: "NAT",
    text,
    options: [],
    correctOptions: [],
    numericAnswer: 3,
    numericTolerance: 0,
    explanation: "A tree with n vertices has n minus one edges, so 4 minus 1 is 3.",
    marks: 1,
    negativeMarks: 0,
    sourceLabel: "PRACTICE",
    sourceName: "Automated QA original question",
    status: "DRAFT",
  };
  try {
    await page.goto("/sign-in");
    await page.getByLabel("Email address").fill(adminEmail);
    await page.getByLabel("Password", { exact: true }).fill(adminPassword);
    const signIn = page.waitForResponse((response) =>
      response.url().endsWith("/api/auth/sign-in/email"),
    );
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    expect((await signIn).ok()).toBe(true);
    await expect(page).toHaveURL(/dashboard/);
    await page.goto("/admin/gate");
    await page.getByLabel("Question data").fill(JSON.stringify([row]));
    await page.getByRole("button", { name: "Validate import" }).click();
    await expect(page.getByText("1 valid · 0 invalid or duplicate")).toBeVisible();
    await page.getByRole("button", { name: "Confirm and import 1 questions" }).click();
    await expect(page.getByLabel("Question data")).toHaveValue("");
    const record = await db.gateQuestion.findFirstOrThrow({ where: { text } });
    await page.goto(`/admin/gate/${record.id}`);
    await page
      .getByRole("textbox", { name: "Explanation", exact: true })
      .fill(row.explanation + " Reviewed for clarity.");
    await page.getByRole("button", { name: "Save for review" }).click();
    await expect(page.getByText("Saved successfully")).toBeVisible();
    expect((await db.gateQuestion.findUniqueOrThrow({ where: { id: record.id } })).status).toBe(
      "REVIEW",
    );
    await page.goto("/admin/gate");
    const questionRow = page.getByRole("row").filter({ hasText: text.slice(0, 70) });
    await questionRow.getByRole("button", { name: "Verify", exact: true }).click();
    await expect(questionRow.getByText("VERIFIED", { exact: true })).toBeVisible();
    await page.getByLabel("Test title", { exact: true }).fill(`QA test ${token}`);
    await page
      .getByLabel("Description", { exact: true })
      .fill("An automated verification test using an original question.");
    await page.getByLabel("Duration (minutes)", { exact: true }).fill("1");
    await page.getByRole("checkbox", { name: text.slice(0, 100) }).check();
    await page.getByRole("button", { name: "Create published test" }).click();
    await expect(page.getByText("Saved successfully")).toBeVisible();
    expect(await db.gateTest.count({ where: { title: `QA test ${token}`, published: true } })).toBe(
      1,
    );
  } finally {
    await db.gateTest.deleteMany({ where: { title: `QA test ${token}` } });
    await db.gateQuestion.deleteMany({ where: { text } });
    await db.auditLog.deleteMany({ where: { userId: adminId } });
    await db.user.delete({ where: { id: adminId } });
  }
});

test("password reset uses a one-time token and revokes previous sessions", async ({ page }) => {
  const email = `recovery-${Date.now()}@example.test`;
  const oldPassword = "Previous-Password-2026!";
  const newPassword = "Updated-Password-2026!";
  const created = await page.request.post("/api/auth/sign-up/email", {
    headers: { Origin: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000" },
    data: { name: "Recovery learner", email, password: oldPassword },
  });
  expect(created.ok()).toBe(true);
  await verifyAndSignIn(page.request, email, oldPassword);
  try {
    await page.goto("/forgot-password");
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText(/If this account exists/)).toBeVisible();
    await page.goto(await latestMail(email, "Reset"));
    await page.getByLabel("New password").waitFor();
    const resetToken = new URL(page.url()).searchParams.get("token");
    await page.getByLabel("New password").fill(newPassword);
    await page.getByRole("button", { name: "Reset password", exact: true }).click();
    await expect(page.getByText(/Password updated/)).toBeVisible();
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
    await page.goto("/sign-in");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(newPassword);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/onboarding|dashboard/);
    const again = await page.request.post("/api/auth/reset-password", {
      headers: { Origin: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000" },
      data: { newPassword, token: resetToken },
    });
    expect(again.ok()).toBe(false);
  } finally {
    await db.user.deleteMany({ where: { email } });
  }
});

test("server rejects cross-origin writes and unauthenticated private actions", async ({
  request,
}) => {
  const cross = await request.post("/api/actions/enroll", {
    headers: { Origin: "https://untrusted.example" },
    data: { courseId: "python-foundations" },
  });
  expect(cross.status()).toBe(403);
  const anonymous = await request.post("/api/actions/enroll", {
    headers: { Origin: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000" },
    data: { courseId: "python-foundations" },
  });
  expect(anonymous.status()).toBe(401);
});
