import { test, expect } from "@playwright/test";
import { db } from "../../server/db";
import { verifyAndSignIn } from "./auth-helpers";
test("LAN mobile login, persistent cookies, answer submission and origin protection", async ({
  browser,
}) => {
  test.skip(
    !process.env.LOCAL_NETWORK_ORIGIN,
    "Requires dev:lan and an exact configured LAN origin.",
  );
  test.setTimeout(120000);
  const origin = process.env.LOCAL_NETWORK_ORIGIN!;
  const context = await browser.newContext({
    baseURL: origin,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  const email = `lan-${Date.now()}@example.test`;
  const password = "LAN-Regression-2026!";
  try {
    const created = await context.request.post("/api/auth/sign-up/email", {
      headers: { Origin: origin },
      data: { name: "LAN learner", email, password },
    });
    expect(created.status()).toBe(200);
    await verifyAndSignIn(context.request, email, password, origin);
    await context.request.post("/api/auth/sign-out", { headers: { Origin: origin }, data: {} });
    await page.goto("/sign-in");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    const response = page.waitForResponse((r) => r.url().endsWith("/api/auth/sign-in/email"));
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    expect((await response).ok()).toBe(true);
    await expect(page).toHaveURL(/onboarding|dashboard/);
    const cookies = await context.cookies();
    expect(
      cookies.some((c) => c.name.includes("session_token") && c.httpOnly && c.sameSite === "Lax"),
    ).toBe(true);
    await page.goto("/gate/pyq?question=demo-cs-001");
    expect(await page.evaluate(() => window.isSecureContext)).toBe(false);
    await page.getByRole("radio").nth(1).check();
    await page.getByRole("button", { name: "Check my answer" }).click();
    await expect(page.getByText("You’ve got it.")).toBeVisible();
    await page.reload();
    expect(page.url()).toContain("/gate/pyq");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const denied = await context.request.post("/api/actions/enroll", {
      headers: { Origin: "https://untrusted.example" },
      data: { courseId: "python-foundations" },
    });
    expect(denied.status()).toBe(403);
    expect(denied.headers()["access-control-allow-origin"]).toBeUndefined();
  } finally {
    await context.close();
    await db.user.deleteMany({ where: { email } });
  }
});
