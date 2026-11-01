import { test, expect, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { db } from "../../server/db";
import { verifyAndSignIn } from "./auth-helpers";
if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error("Day 3 browser checks require the isolated restore database.");
const origin = "http://localhost:3002",
  password = "Day-Three-Fixture-2026!";
const emails: string[] = [];
async function register(request: APIRequestContext) {
  const email = `day3-browser-${randomUUID()}@example.test`;
  emails.push(email);
  expect(
    (
      await request.post(`${origin}/api/auth/sign-up/email`, {
        headers: { Origin: origin },
        data: { name: "Day Three Learner", email, password },
      })
    ).ok(),
  ).toBe(true);
  await verifyAndSignIn(request, email, password, origin);
  return db.user.findUniqueOrThrow({ where: { email } });
}
test.afterAll(async () => {
  await db.user.deleteMany({ where: { email: { in: emails } } });
  await db.$disconnect();
});
test.setTimeout(120000);
test("real concurrent HTTP exam requests keep version conflicts explicit and finalization once-only", async ({
  page,
}) => {
  const user = await register(page.request);
  const headers = { Origin: origin };
  const started = await page.request.post("/api/actions/test-start", {
    headers,
    data: { testId: "demo-workflow" },
  });
  const id = (await started.json()).data.id;
  const saves = await Promise.all(
    Array.from({ length: 4 }, (_, i) =>
      page.request.post("/api/actions/test-save", {
        headers,
        data: {
          id,
          answers: { "demo-cs-001": { answer: [1], timeSeconds: i + 1 } },
          reviewIds: [],
          visitedIds: [],
          version: 0,
        },
      }),
    ),
  );
  expect(saves.filter((r) => r.status() === 200)).toHaveLength(1);
  expect(saves.filter((r) => r.status() === 409)).toHaveLength(3);
  expect(saves.every((r) => !!r.headers()["x-request-id"])).toBe(true);
  const submitted = await Promise.all(
    Array.from({ length: 4 }, () =>
      page.request.post("/api/actions/test-submit", { headers, data: { id } }),
    ),
  );
  expect(submitted.every((r) => r.status() === 200)).toBe(true);
  const analytics = await page.request.get("/api/gate/analytics");
  expect(analytics.ok()).toBe(true);
  expect((await analytics.json()).examSummary).toMatchObject({
    correct: 1,
    incorrect: 0,
    unanswered: 8,
    net: 1,
  });
  expect(
    await db.xPTransaction.count({ where: { userId: user.id, event: "TEST", reference: id } }),
  ).toBe(1);
  await page.goto("/gate/analytics");
  await expect(page.getByText("Completed tests", { exact: true })).toBeVisible();
  const late = await page.request.post("/api/actions/test-save", {
    headers,
    data: { id, answers: {}, reviewIds: [], visitedIds: [], version: 1 },
  });
  expect(late.status()).toBe(409);
});
test("export/deletion enforce auth, ownership, reauthentication, origin and session revocation", async ({
  page,
  browser,
}) => {
  expect((await page.request.get("/api/account/export")).status()).toBe(401);
  expect((await page.request.get("/api/gate/analytics")).status()).toBe(401);
  expect(
    (
      await page.request.post("/api/account/delete", {
        headers: { Origin: origin },
        data: { password, confirmation: "DELETE MY ACCOUNT" },
      })
    ).status(),
  ).toBe(401);
  const user = await register(page.request);
  const otherContext = await browser.newContext({ baseURL: origin });
  const other = await register(otherContext.request);
  try {
    await page.request.post("/api/actions/enroll", {
      headers: { Origin: origin },
      data: { courseId: "python-foundations" },
    });
    const exported = await page.request.get(`/api/account/export?userId=${other.id}`);
    expect(exported.headers()["cache-control"]).toBe("no-store");
    const data = await exported.json();
    expect(data.account.id).toBe(user.id);
    expect(data.enrollments).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain(other.email);
    const foreign = await otherContext.request.get(`/api/gate/analytics?userId=${user.id}`);
    expect((await foreign.json()).completedTests).toBe(0);
    const inject = await page.request.post("/api/account/delete", {
      headers: { Origin: origin },
      data: { userId: other.id, password, confirmation: "DELETE MY ACCOUNT" },
    });
    expect(inject.status()).toBe(400);
    const denied = await page.request.post("/api/account/delete", {
      headers: { Origin: "https://untrusted.example" },
      data: { password, confirmation: "DELETE MY ACCOUNT" },
    });
    expect(denied.status()).toBe(403);
    await page.goto("/settings");
    const downloadEvent = page.waitForEvent("download");
    await page.getByRole("link", { name: "Download my data" }).click();
    const download = await downloadEvent;
    expect(download.suggestedFilename()).toBe("codeverse-account.json");
    expect(await download.failure()).toBeNull();
    await page.getByText("Delete my account permanently", { exact: true }).click();
    await page.getByLabel("Current password", { exact: true }).fill("Incorrect-password!");
    await page.getByLabel("Type DELETE MY ACCOUNT", { exact: true }).fill("DELETE MY ACCOUNT");
    await page.getByRole("button", { name: "Permanently delete my account", exact: true }).click();
    await expect(page.locator("form [role=alert]")).toContainText("incorrect");
    await page.getByLabel("Current password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Permanently delete my account", exact: true }).click();
    await expect(page).toHaveURL(/sign-in\?deleted=1/);
    expect((await page.request.get("/api/account/export")).status()).toBe(401);
    expect(await db.user.count({ where: { id: user.id } })).toBe(0);
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
    expect(await db.user.count({ where: { id: other.id } })).toBe(1);
  } finally {
    await otherContext.close();
  }
});
