import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { hashPassword } from "better-auth/crypto";
import { db } from "../../server/db";
import type { ExecutionResult } from "../../lib/ide/languages";
const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
test.setTimeout(180000);
test.use({ actionTimeout: 15000 });
let id: string;
test.beforeEach(async ({ page }) => {
  id = "ide-browser-" + randomUUID();
  const password = "Fixture-" + randomUUID();
  await db.user.create({
    data: {
      id,
      name: "IDE learner",
      email: id + "@example.test",
      emailVerified: true,
      profile: { create: { onboardingComplete: true } },
      accounts: {
        create: {
          id: randomUUID(),
          accountId: id,
          providerId: "credential",
          password: await hashPassword(password),
        },
      },
    },
  });
  const signIn = () =>
    page.request.post("/api/auth/sign-in/email", {
      headers: { Origin: origin },
      data: { email: id + "@example.test", password },
    });
  let login = await signIn();
  if (login.status() === 429) {
    // Several independent accounts share this test host's IP. Respect the
    // deployed limiter; never disable it or clear shared rate-limit records.
    const retrySeconds = Number(login.headers()["retry-after"] ?? 60);
    expect(Number.isFinite(retrySeconds) && retrySeconds >= 0 && retrySeconds <= 60).toBe(true);
    await delay((retrySeconds + 1) * 1000);
    login = await signIn();
  }
  expect(login.status()).toBe(200);
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/practice");
  await expect(page.getByLabel("Source code", { exact: true })).toBeVisible();
});
test.afterEach(async () => {
  await db.user.deleteMany({ where: { id } });
});
async function workerRun(page: Page, languageId: string, source: string, stdin = "") {
  return page.evaluate(
    ({ languageId, source, stdin }) =>
      new Promise<ExecutionResult>((resolve, reject) => {
        const worker = new Worker("/ide-assets/runtime.js");
        const timer = setTimeout(() => {
          worker.terminate();
          reject(new Error("Worker did not finish"));
        }, 15000);
        worker.onerror = () => {
          clearTimeout(timer);
          worker.terminate();
          reject(new Error("Worker startup failed"));
        };
        worker.onmessage = (e) => {
          clearTimeout(timer);
          worker.terminate();
          resolve(e.data);
        };
        worker.postMessage({ executionId: crypto.randomUUID(), languageId, source, stdin });
      }),
    { languageId, source, stdin },
  );
}
test("JavaScript real runtime: input, errors, deadlines, limits, isolation and repeat execution", async ({
  page,
}) => {
  const hello = await workerRun(
    page,
    "javascript",
    'console.log("Hello World"); console.log(readline()); console.log(readline());',
    "Ada\n42",
  );
  expect(hello.status).toBe("SUCCEEDED");
  expect(hello.stdout).toBe("Hello World\nAda\n42\n");
  expect(hello.runtimeVersion).toContain("QuickJS");
  expect((await workerRun(page, "javascript", "const = ;")).compilerErrors).toContain(
    "SyntaxError",
  );
  expect(
    (await workerRun(page, "javascript", 'throw new Error("expected failure")')).stderr,
  ).toContain("expected failure");
  expect((await workerRun(page, "javascript", "while(true) {}")).status).toBe("TIMED_OUT");
  expect(
    (
      await workerRun(
        page,
        "javascript",
        "const oversized = new ArrayBuffer(64 * 1024 * 1024); console.log(oversized.byteLength);",
      )
    ).status,
  ).toBe("FAILED");
  expect((await workerRun(page, "javascript", 'console.log("x".repeat(40000));')).status).toBe(
    "FAILED",
  );
  const isolated = await workerRun(
    page,
    "javascript",
    "console.log(typeof fetch, typeof process, typeof document, typeof require);",
  );
  expect(isolated.stdout).toBe("undefined undefined undefined undefined\n");
  expect((await workerRun(page, "javascript", "console.log(2 + 3)")).stdout).toBe("5\n");
});
test("SQLite real runtime: joins, subqueries, read-only isolation, errors and resource limits", async ({
  page,
}) => {
  const joined = await workerRun(
    page,
    "sql",
    "SELECT c.title, COUNT(*) FROM courses c JOIN enrollments e ON c.id=e.course_id GROUP BY c.id ORDER BY c.id",
  );
  expect(joined.status).toBe("SUCCEEDED");
  expect(joined.tables![0].values).toEqual([
    ["Python", 2],
    ["Web", 1],
  ]);
  expect(joined.runtimeVersion).toContain("SQLite");
  expect(
    (
      await workerRun(
        page,
        "sql",
        "SELECT name FROM students WHERE id IN (SELECT student_id FROM enrollments WHERE course_id=2)",
      )
    ).tables![0].values,
  ).toEqual([["Dev"]]);
  for (const source of [
    "SELECT missing FROM nowhere",
    "SELECT 1; DELETE FROM students;",
    "ATTACH DATABASE 'x' AS x",
    "SELECT load_extension('x')",
    "SELECT * FROM User",
    "SELECT hex(zeroblob(100000000))",
  ])
    expect((await workerRun(page, "sql", source)).status, source).toBe("FAILED");
  expect(
    (
      await workerRun(
        page,
        "sql",
        "WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n WHERE x<300) SELECT x FROM n",
      )
    ).status,
  ).toBe("FAILED");
  expect((await workerRun(page, "sql", "SELECT COUNT(*) FROM students")).tables![0].values).toEqual(
    [[2]],
  );
});
test("IDE controls save and reopen projects, really cancel workers and block absent compilers", async ({
  page,
}) => {
  await page.getByRole("combobox", { name: "Language", exact: true }).selectOption("javascript");
  const editor = page.getByLabel("Source code", { exact: true });
  await editor.fill("console.log(readline());");
  await page.getByLabel("Standard input").fill("Saved input");
  await page.getByLabel("Project name").fill("Persisted JS");
  await page.getByRole("button", { name: "Save code", exact: true }).click();
  await expect(page.getByText("Project saved to your account.", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Persisted JS · JavaScript" }).click();
  await expect(editor).toContainText("console.log(readline());");
  await expect(page.getByLabel("Standard input")).toHaveValue("Saved input");
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  await expect(page.getByTestId("stdout")).toContainText("Saved input");
  await page.getByRole("button", { name: "Save as copy", exact: true }).click();
  await expect(page.getByLabel("Project name")).toHaveValue("Persisted JS (copy)");
  expect(await db.codingProject.count({ where: { userId: id } })).toBe(2);
  await page.getByRole("button", { name: "Delete saved project", exact: true }).click();
  await expect(
    page.getByText("Saved project deleted. Your current editor copy is still available.", {
      exact: true,
    }),
  ).toBeVisible();
  expect(await db.codingProject.count({ where: { userId: id } })).toBe(1);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download source", exact: true }).click();
  expect((await downloadPromise).suggestedFilename()).toBe("main.js");
  await editor.fill("while(true) {}");
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  await page.getByRole("button", { name: "Stop execution" }).click();
  await expect(page.getByTestId("execution-status")).toHaveText("CANCELLED");
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  await expect(page.getByTestId("execution-status")).toHaveText("TIMED_OUT");
  // Pathological GC may not return through the guest interrupt handler. The
  // actual IDE's independent watchdog must terminate the whole worker as well.
  await editor.fill("let a=[]; while(true) a.push(new Array(100000).fill(1));");
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  await expect(page.getByTestId("execution-status")).toHaveText(/^(FAILED|TIMED_OUT)$/);
  await page.getByRole("combobox", { name: "Language", exact: true }).selectOption("sql");
  await editor.fill(
    "WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n) SELECT sum(x) FROM n;",
  );
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  await page.getByRole("button", { name: "Stop execution" }).click();
  await expect(page.getByTestId("execution-status")).toHaveText("CANCELLED");
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  await expect(page.getByTestId("execution-status")).toHaveText("TIMED_OUT");
  await page.getByRole("combobox", { name: "Language", exact: true }).selectOption("python");
  await expect(page.getByRole("button", { name: "Run code", exact: true })).toBeDisabled();
  const unsupported = await page.request.post("/api/playground/execute", {
    headers: { Origin: origin },
    data: { languageId: "python", source: "print(1)", stdin: "" },
  });
  expect(unsupported.status()).toBe(503);
  expect((await unsupported.json()).status).toBe("UNAVAILABLE");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test("web preview works with an opaque origin and blocked network", async ({ page }) => {
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  const frame = page.frameLocator('iframe[title="Sandboxed code preview"]');
  await frame.getByRole("button", { name: "Say hello" }).click();
  await expect(frame.getByText("Your journey starts here!")).toBeVisible();
  await expect(frame.locator("body")).toHaveCSS("background-color", "rgb(245, 243, 255)");
  const iframe = (await (await page
    .locator('iframe[title="Sandboxed code preview"]')
    .elementHandle())!.contentFrame())!;
  expect(
    await iframe.evaluate(() => {
      try {
        return parent.document.title;
      } catch {
        return "blocked";
      }
    }),
  ).toBe("blocked");
  expect(
    await iframe.evaluate(async () => {
      try {
        await fetch("http://localhost:3002/api/health");
        return "allowed";
      } catch {
        return "blocked";
      }
    }),
  ).toBe("blocked");
  await page.getByRole("button", { name: "Close preview" }).click();
  await expect(page.locator("iframe")).toHaveCount(0);
});
test("exercise starter and submission follow enrollment rules without leaking answer keys", async ({
  page,
}) => {
  const e = await db.courseExercise.findFirstOrThrow({
    where: { language: "java", evaluationMode: "REVIEW" },
  });
  await page.goto(`/practice?exercise=${e.id}`);
  await expect(
    page.getByRole("heading", { name: "This page is outside our orbit." }),
  ).toBeVisible();
  await db.enrollment.create({ data: { userId: id, courseId: "java-programming" } });
  await page.goto(`/practice?exercise=${e.id}`);
  await expect(page.getByRole("combobox", { name: "Language", exact: true })).toHaveValue("java");
  await expect
    .poll(async () =>
      (await page.getByLabel("Source code", { exact: true }).locator(".cm-line").allTextContents())
        .join("\n")
        .trim(),
    )
    .toBe(e.starterCode.trim());
  await page
    .getByLabel("Source code", { exact: true })
    .fill("class Main { public static void main(String[] a) {} }");
  await page.getByRole("button", { name: "Submit for review", exact: true }).click();
  await expect(
    page.getByText("Saved for human review. Code was not executed.", { exact: true }),
  ).toBeVisible();
  expect(
    (await db.exerciseSubmission.findFirstOrThrow({ where: { userId: id, exerciseId: e.id } }))
      .status,
  ).toBe("PENDING_REVIEW");
  expect(await db.lessonProgress.count({ where: { userId: id, lessonId: e.lessonId } })).toBe(0);
});

test("project APIs enforce authentication, exact origin, bounded payloads and owned records", async ({
  page,
  request,
}) => {
  expect((await request.get("/api/playground/projects")).status()).toBe(401);
  const body = {
    name: "API project",
    languageId: "javascript",
    files: { "main.js": "console.log(1)" },
    stdin: "",
  };
  expect(
    (
      await page.request.post("/api/playground/projects", {
        headers: { Origin: "https://untrusted.example" },
        data: body,
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await page.request.post("/api/playground/projects", {
        headers: { Origin: origin },
        data: { ...body, userId: "other" },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await page.request.post("/api/playground/projects", {
        headers: { Origin: origin },
        data: { ...body, stdin: "x".repeat(310000) },
      })
    ).status(),
  ).toBe(413);
  const created = await page.request.post("/api/playground/projects", {
    headers: { Origin: origin },
    data: body,
  });
  expect(created.status()).toBe(200);
  const saved = await created.json();
  expect(saved.userId).toBe(id);
  const foreign = "ide-foreign-" + randomUUID();
  await db.user.create({
    data: { id: foreign, name: "Foreign", email: foreign + "@example.test" },
  });
  try {
    const project = await db.codingProject.create({ data: { userId: foreign, ...body } });
    const listed = await (await page.request.get("/api/playground/projects")).json();
    expect(listed.map((p: { id: string }) => p.id)).not.toContain(project.id);
    expect(
      (
        await page.request.post("/api/playground/projects", {
          headers: { Origin: origin },
          data: { ...body, id: project.id, version: 0 },
        })
      ).status(),
    ).toBe(404);
    expect(
      (
        await page.request.delete("/api/playground/projects", {
          headers: { Origin: origin },
          data: { id: project.id, version: 0 },
        })
      ).status(),
    ).toBe(409);
  } finally {
    await db.user.delete({ where: { id: foreign } });
  }
});

test("published web lesson starters select their file and reset to the lesson example", async ({
  page,
}) => {
  for (const mode of ["css", "javascript"]) {
    const lesson = await db.lesson.findFirstOrThrow({
      where: {
        status: "PUBLISHED",
        content: { contains: "```" + mode },
        module: { status: "PUBLISHED", course: { published: true, skills: { has: "HTML" } } },
      },
      include: { module: true },
    });
    await db.enrollment.upsert({
      where: { userId_courseId: { userId: id, courseId: lesson.module.courseId } },
      create: { userId: id, courseId: lesson.module.courseId },
      update: {},
    });
    await page.goto(`/practice?lesson=${lesson.id}`);
    await expect(page.getByRole("combobox", { name: "Language", exact: true })).toHaveValue(mode);
    const code = /```([\w+#-]+)\s*\n([\s\S]*?)```/.exec(lesson.content)![2].trim();
    const editor = page.getByLabel("Source code", { exact: true });
    const content = async () =>
      (await editor.locator(".cm-line").allTextContents()).join("\n").trim();
    await expect.poll(content).toBe(code);
    await expect(page.getByRole("button", { name: "Close preview" })).toBeVisible();
    await editor.fill("changed");
    await page.getByRole("button", { name: "Reset code", exact: true }).click();
    await expect.poll(content).toBe(code);
  }
});
