import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db } from "../../server/db";
if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error("AI browser tests require an isolated database.");
const origin = process.env.PLAYWRIGHT_BASE_URL!;
let userId: string;
test.setTimeout(120000);
test.beforeEach(async ({ page }) => {
  userId = `ai-browser-${randomUUID()}`;
  const password = `Fixture-${randomUUID()}`;
  await db.user.create({
    data: {
      id: userId,
      name: "Notebook learner",
      email: `${userId}@example.test`,
      emailVerified: true,
      profile: { create: { onboardingComplete: true } },
      accounts: {
        create: {
          id: randomUUID(),
          accountId: userId,
          providerId: "credential",
          password: await hashPassword(password),
        },
      },
    },
  });
  const response = await page.request.post("/api/auth/sign-in/email", {
    headers: { Origin: origin },
    data: { email: `${userId}@example.test`, password },
  });
  expect(response.status()).toBe(200);
  page.on("dialog", (d) => d.accept());
});
test.afterEach(async () => {
  await db.user.deleteMany({ where: { id: userId } });
});
test("private notebook lifecycle, upload, retrieval, mobile layout and HTTP access controls", async ({
  page,
  playwright,
}) => {
  await page.goto("/notebooks");
  await page.getByLabel("Notebook title", { exact: true }).fill("Memory revision");
  await page.getByLabel("Folder or topic").fill("GATE");
  await page.getByRole("button", { name: "Create & Open Notebook", exact: true }).click();
  await expect(page).toHaveURL(/\/notebooks\/[^/?]+$/);
  await page.getByLabel("Upload study source").setInputFiles({
    name: "memory.md",
    mimeType: "text/markdown",
    buffer: Buffer.from(
      "Paging divides virtual memory into fixed-size pages.\nA page table maps virtual pages to physical frames.",
    ),
  });
  await expect(page.getByText('Source "memory.md" is ready.')).toBeVisible();
  await page.getByLabel("Question or topic").fill("paging");
  await expect(page.getByRole("button", { name: "Ask AI Assistant" })).toBeDisabled();
  await page.getByRole("radio", { name: "Search Uploaded Documents" }).check();
  await page.getByRole("button", { name: "Search Documents", exact: true }).click();
  await expect(page.getByRole("region", { name: "Document search results" })).toContainText(
    "fixed-size pages",
  );
  await expect(page.getByText(/Direct Source Matches/)).toHaveCount(0);
  const id = page.url().split("/").at(-1)!;
  expect(
    (
      await page.request.post(`/api/notebooks/${id}/study`, {
        headers: { Origin: "https://foreign.example" },
        data: {},
      })
    ).status(),
  ).toBe(403);
  const anonymous = await playwright.request.newContext({ baseURL: origin });
  expect((await anonymous.get(`/api/notebooks/${id}`)).status()).toBe(401);
  await anonymous.dispose();
  const tooLarge = await page.request.post(`/api/notebooks/${id}/sources`, {
    headers: { Origin: origin, "X-File-Name": "large.txt", "Content-Type": "text/plain" },
    data: Buffer.alloc(2000001, 65),
  });
  expect(tooLarge.status()).toBe(413);
  await page.reload();
  await expect(page.getByText("memory.md", { exact: true })).toBeVisible();
  await page.screenshot({ path: ".local/ai-notebook-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: ".local/ai-notebook-mobile.png", fullPage: true });
  await page.getByText("Notebook settings", { exact: true }).click();
  await page.getByLabel("Notebook title", { exact: true }).fill("Renamed notebook");
  await page.getByRole("button", { name: "Save name and folder" }).click();
  await expect(page.getByRole("heading", { name: "Renamed notebook" })).toBeVisible();
  await page.getByRole("button", { name: "Delete notebook", exact: true }).click();
  await expect(page).toHaveURL(/\/notebooks$/);
  expect(await db.studyNotebook.count({ where: { userId } })).toBe(0);
});
test("coding proposals are reviewable, rejectable, undoable and never auto-saved (fixture transport)", async ({
  page,
}) => {
  await page.route("**/api/playground/assistant", async (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: { configured: true, state: "Test transport", history: [] } });
    const input = route.request().postDataJSON();
    const proposal = {
      explanation: "Test transport proposal; not a live Cursor response.",
      changes: [
        {
          file: input.file,
          before: input.files[input.file],
          after: "<h1>Reviewed fixture change</h1>",
        },
      ],
    };
    await route.fulfill({
      contentType: "application/x-ndjson",
      body:
        JSON.stringify({ type: "status", text: "Fixture running" }) +
        "\n" +
        JSON.stringify({ type: "result", proposal }) +
        "\n",
    });
  });
  await page.goto("/practice");
  const editor = page.getByLabel("Source code", { exact: true });
  await expect(editor).toBeVisible();
  const before = await editor.innerText();
  await page.getByLabel("Instructions", { exact: true }).fill("Improve this file");
  await page.getByRole("button", { name: "Ask Cursor" }).click();
  await expect(page.getByRole("button", { name: "Accept changes" })).toBeVisible();
  expect(await editor.innerText()).toBe(before);
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  expect(await editor.innerText()).toBe(before);
  await page.getByRole("button", { name: "Ask Cursor" }).click();
  await page.getByRole("button", { name: "Accept changes" }).click();
  await expect(editor).toContainText("Reviewed fixture change");
  await page.getByRole("button", { name: "Undo accepted changes" }).click();
  expect(await editor.innerText()).toBe(before);
  await page.getByRole("button", { name: "Ask Cursor" }).click();
  await expect(page.getByRole("button", { name: "Accept changes" })).toBeVisible();
  await editor.fill("<h2>Intervening manual edit</h2>");
  await page.getByRole("button", { name: "Accept changes" }).click();
  await expect(
    page.getByText("The file changed. Review a fresh proposal before applying or undoing."),
  ).toBeVisible();
  await expect(editor).toContainText("Intervening manual edit");
  expect(await db.codingProject.count({ where: { userId } })).toBe(0);
  await page.screenshot({ path: ".local/ai-assistant-desktop.png", fullPage: true });
});
test("saved cited flashcards and quizzes are interactive and clearly labelled (fixture content)", async ({
  page,
}) => {
  const n = await db.studyNotebook.create({ data: { userId, title: "Study interaction fixture" } });
  const s = await db.studySource.create({
    data: {
      notebookId: n.id,
      title: "Memory notes",
      kind: "text",
      status: "READY",
      chunks: [
        {
          id: "0-0",
          location: "Lines 1–1",
          text: "Paging divides virtual memory into fixed-size pages.",
        },
      ],
    },
  });
  const citation = {
    sourceId: s.id,
    chunkId: "0-0",
    quote: "virtual memory into fixed-size pages",
  };
  await db.studyResource.create({
    data: {
      notebookId: n.id,
      kind: "flashcards",
      question: "Paging cards",
      level: "beginner",
      provider: "Test fixture",
      content: {
        insufficient: false,
        blocks: [],
        quiz: [],
        cards: [
          { front: "What is paging?", back: "Memory divided into fixed-size pages.", citation },
        ],
      },
    },
  });
  await db.studyResource.create({
    data: {
      notebookId: n.id,
      kind: "quiz",
      question: "Paging quiz",
      level: "beginner",
      provider: "Test fixture",
      content: {
        insufficient: false,
        blocks: [],
        cards: [],
        quiz: [
          {
            question: "What size are pages?",
            options: ["Fixed", "Random", "Always one byte", "No size"],
            correct: 0,
            explanation: "The source says fixed-size pages.",
            citation,
          },
        ],
      },
    },
  });
  await page.goto(`/notebooks/${n.id}`);
  await page.getByRole("button", { name: "Saved", exact: true }).click();
  await page.getByRole("button", { name: "[flashcards] Paging cards" }).click();
  await page.getByRole("button", { name: /What is paging/ }).click();
  await expect(
    page.getByText("Memory divided into fixed-size pages.", { exact: true }),
  ).toBeVisible();
  await page.getByText(/Memory notes · Lines 1–1/).click();
  await expect(page.locator("blockquote")).toContainText("virtual memory");
  await page.getByRole("button", { name: "Saved", exact: true }).click();
  await page.getByRole("button", { name: "[quiz] Paging quiz" }).click();
  await page.getByRole("button", { name: "A. Fixed", exact: true }).click();
  await expect(page.getByText("✓ Correct", { exact: true })).toBeVisible();
  await expect(page.getByText(/These are not authentic GATE/)).toBeVisible();
  await page.getByRole("button", { name: "Retake Quiz" }).click();
  await expect(page.getByRole("button", { name: "A. Fixed", exact: true })).toBeEnabled();
});

test("legacy audio reads cited blocks and private code opens by authenticated reference", async ({
  page,
}) => {
  const n = await db.studyNotebook.create({ data: { userId, title: "Audio and code fixture" } });
  const s = await db.studySource.create({
    data: {
      notebookId: n.id,
      title: "Python source",
      kind: "text",
      status: "READY",
      chunks: [
        { id: "0-0", location: "Lines 1–1", text: "Use print to display a value in Python." },
      ],
    },
  });
  const text = "Use print to display a value.\n```python\nprint('private sample')\n```";
  await db.studyResource.create({
    data: {
      notebookId: n.id,
      kind: "audio-overview",
      question: "Read-aloud fixture",
      provider: "Test fixture",
      level: "beginner",
      content: {
        insufficient: false,
        cards: [],
        quiz: [],
        blocks: [
          { text, citation: { sourceId: s.id, chunkId: "0-0", quote: "print to display a value" } },
        ],
        audioOverview: { title: "Legacy audio", script: "UNCITED_LEGACY_TEXT" },
      },
    },
  });
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        speak: (utterance: SpeechSynthesisUtterance) => {
          document.documentElement.dataset.spoken = utterance.text;
        },
        cancel: () => {},
      },
    });
  });
  await page.goto(`/notebooks/${n.id}`);
  await expect(page.getByText("UNCITED_LEGACY_TEXT")).toHaveCount(0);
  await page.getByRole("button", { name: "Listen in Browser" }).click();
  expect(await page.locator("html").getAttribute("data-spoken")).toBe(text);
  await page.getByRole("button", { name: "Stop Audio", exact: true }).click();
  const link = page.getByRole("link", { name: "Open in Playground" });
  expect(await link.getAttribute("href")).not.toContain("private");
  expect(await link.getAttribute("href")).not.toContain("code=");
  await link.click();
  await expect(page.getByLabel("Source code", { exact: true })).toContainText("private sample");
  expect(page.url()).not.toContain("private");
});
