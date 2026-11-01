import { test, expect } from "@playwright/test";
import { db } from "../../server/db";
import { latestMail } from "./auth-helpers";
test.setTimeout(120000);
let generatedEmail: string | undefined;
test.afterEach(async () => {
  if (generatedEmail) {
    await db.user.deleteMany({ where: { email: generatedEmail } });
    generatedEmail = undefined;
  }
});
test("register, onboard, learn, practice, submit test and enforce admin access", async ({
  page,
}) => {
  // This journey cold-compiles many routes on the bounded development runner.
  // Keep production acceptance at two minutes; allow three for development compilation.
  test.setTimeout(process.env.APP_ENV === "staging" ? 120000 : 180000);
  const email = `e2e-${Date.now()}@example.test`;
  generatedEmail = email;
  const password = "Codeverse-test-2026!";
  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill("Test Explorer");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create your account" }).click();
  await expect(page.getByText(/Account created. Check your email/)).toBeVisible();
  await page.goto(await latestMail(email, "Verify"));
  await expect(page.getByText("Email verified. You can now sign in.")).toBeVisible();
  await page.getByRole("link", { name: "Back to sign in" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto("/onboarding");
  await page.getByLabel("Coding", { exact: true }).check();
  await page.getByLabel("GATE", { exact: true }).check();
  await page.getByRole("button", { name: "Build my learning dashboard" }).click();
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByRole("heading", { name: /Welcome back/ })).toBeVisible();
  await page.goto("/courses/python-foundations");
  await page.getByRole("button", { name: "Enroll for free" }).click();
  await expect(page).toHaveURL(/learn\/python-foundations/);
  await page.getByRole("button", { name: "Mark complete" }).click();
  await expect(page.getByRole("button", { name: /Completed/ })).toBeVisible();
  await page.goto("/learn/python-foundations/python-foundations-quiz");
  await page.getByText("0, 1, 2", { exact: true }).click();
  await page.getByText("Work an example and explain your reasoning", { exact: true }).click();
  await page.getByRole("button", { name: "Submit knowledge check" }).click();
  await expect(page.getByText(/100% · Checkpoint passed/)).toBeVisible();
  await page.goto("/gate/pyq?question=practice-3");
  await page.getByRole("radio", { name: "B.12" }).check();
  await page.getByRole("button", { name: "Check my answer" }).click();
  await expect(page.getByText("You’ve got it.")).toBeVisible();
  await page.goto("/gate/mock-tests");
  await page
    .locator(".card")
    .filter({ has: page.getByRole("heading", { name: "CS Diagnostic", exact: true }) })
    .getByRole("button", { name: "Start or resume test" })
    .click();
  await expect(page).toHaveURL(/mock-tests\/.+/);
  await page.getByLabel("Numerical answer").fill("3.333");
  await page.getByRole("button", { name: "Save & next", exact: true }).click();
  await expect(page.getByText("All answers saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/1 answered/)).toBeVisible();
  await page.getByRole("button", { name: "Finish test" }).click();
  await page.getByRole("button", { name: "Confirm submission" }).click();
  await expect(page).toHaveURL(/gate\/results/);
  await expect(page.getByRole("heading", { name: "Subject breakdown" })).toBeVisible();
  await page.goto("/gate/analytics");
  await expect(page.getByRole("heading", { name: "Subject accuracy" })).toBeVisible();
  await page.goto("/projects/responsive-portfolio");
  // all() does not wait for a streamed form; otherwise zero milestones can be selected.
  await expect(page.getByRole("checkbox")).toHaveCount(4);
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await page
    .getByLabel("Repository URL", { exact: true })
    .fill("https://github.com/example/codeverse-qa");
  await page
    .getByLabel("Describe your approach")
    .fill("An original accessible portfolio with responsive layout and keyboard navigation.");
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByText("Saved successfully")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Awaiting review", { exact: true })).toBeVisible();
  await page.goto("/practice");
  await page.getByRole("button", { name: "Run code" }).click();
  const preview = page.frameLocator('iframe[title="Sandboxed code preview"]');
  await preview.getByRole("button", { name: "Say hello" }).click();
  await expect(preview.getByText("Your journey starts here!")).toBeVisible();
  await page.goto("/admin");
  await expect(page).toHaveURL(/dashboard/);
  // The denied server route redirects during streaming. Wait for the destination
  // document to finish loading before interacting with its client-side controls.
  await page.waitForLoadState("load");
  const denied = await page.request.post("/api/actions/admin-publish", {
    headers: { Origin: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000" },
    data: { id: "python-foundations", published: false },
  });
  expect(denied.status()).toBe(403);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/sign-in/);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
});
test("public pages and mobile catalog have no overflow", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/courses", "/learning-paths", "/projects", "/privacy"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
});
