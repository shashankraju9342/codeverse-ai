import { test, expect, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { db } from "../../server/db";
import { verifyAndSignIn } from "./auth-helpers";
if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error("Course browser checks require the isolated restore database.");
const origin = "http://localhost:3002",
  headers = { Origin: origin },
  password = "Course-Learner-2026!";
const ids: string[] = [];
async function register(request: APIRequestContext, admin = false) {
  const email = "course-browser-" + randomUUID() + "@example.test";
  const response = await request.post("/api/auth/sign-up/email", {
    headers,
    data: { name: "Course Learner", email, password },
  });
  expect(response.ok()).toBe(true);
  await verifyAndSignIn(request, email, password, origin);
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  ids.push(user.id);
  await db.profile.upsert({
    where: { userId: user.id },
    create: { userId: user.id, onboardingComplete: true },
    update: { onboardingComplete: true },
  });
  if (admin) await db.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
  return user;
}
async function action(request: APIRequestContext, name: string, data: unknown) {
  const response = await request.post("/api/actions/" + name, { headers, data });
  expect(response.ok(), name + ": " + (await response.text())).toBe(true);
  return (await response.json()).data;
}
test.afterAll(async () => {
  await db.auditLog.deleteMany({ where: { userId: { in: ids } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});
test.setTimeout(180000);
test("Python reference module: exercise feedback, quiz, project review, browser return and mobile layout", async ({
  page,
  browser,
}) => {
  const learner = await register(page.request);
  await action(page.request, "enroll", { courseId: "python-foundations" });
  await page.goto("/learn/python-foundations/python-values-assignment");
  await expect(page.getByRole("heading", { name: "Values, names and assignment" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy code" }).first()).toBeVisible();
  const first = page.getByRole("region", { name: "Trace reassignment" });
  await first.getByLabel("Your response").fill("9");
  await first.getByRole("button", { name: "Save draft" }).click();
  await expect(first.getByRole("status")).toContainText("Draft saved");
  await first.getByRole("button", { name: "Check response" }).click();
  await expect(first.getByRole("status")).toContainText("FAILED");
  await page.reload();
  await expect(first.getByLabel("Your response")).toHaveValue("9");
  await first.getByLabel("Your response").fill("360");
  await first.getByRole("button", { name: "Check response" }).click();
  await expect(first.getByRole("status")).toContainText("PASSED");
  await first.getByRole("button", { name: "Show reference solution" }).click();
  await expect(first.getByText("Assignment stores the result", { exact: false })).toBeVisible();
  await expect(first.getByRole("button", { name: "Run code unavailable" })).toBeDisabled();
  const second = page.getByRole("region", { name: "Repair the receipt" });
  await second.getByLabel("Your response").fill("total = price * quantity");
  await second.getByRole("button", { name: "Check response" }).click();
  await expect(second.getByRole("status")).toContainText("PASSED");
  await page.getByRole("button", { name: "Mark complete" }).click();
  await expect(page.getByRole("button", { name: "Completed · review again" })).toBeVisible();
  const modules = await db.module.findMany({
    where: { courseId: "python-foundations" },
    include: { lessons: { include: { exercises: true } } },
  });
  for (const l of modules.flatMap((m) => m.lessons).filter((l) => l.type !== "QUIZ")) {
    for (const e of l.exercises.filter((e) => e.required))
      await action(page.request, "exercise", {
        exerciseId: e.id,
        source: "",
        answer: e.acceptedAnswers[0],
        submit: true,
        requestId: randomUUID(),
      });
    await action(page.request, "complete-lesson", { lessonId: l.id });
  }
  // Exercise every rendered question format through the actual browser form.
  const quiz = await db.quiz.findUniqueOrThrow({
    where: { id: "python-values-quiz" },
    include: { questions: { orderBy: { position: "asc" } } },
  });
  await page.goto("/learn/python-foundations/python-values-quiz");
  for (const [i, q] of quiz.questions.entries()) {
    const group = page.locator("fieldset").nth(i);
    if (q.kind === "MSQ")
      for (const n of q.answerKey as number[]) await group.getByRole("checkbox").nth(n).check();
    else if (q.options.length) await group.getByRole("radio").nth(q.correct).check();
    else
      await group
        .getByLabel("Your answer")
        .fill(
          q.kind === "NUMERIC"
            ? String((q.answerKey as { value: number }).value)
            : (q.answerKey as string[])[0],
        );
  }
  await page.getByRole("button", { name: "Submit knowledge check" }).click();
  await expect(page.getByRole("heading", { name: "100% · Checkpoint passed" })).toBeVisible();
  const intro = await db.quiz.findUniqueOrThrow({
    where: { lessonId: "python-foundations-quiz" },
    include: { questions: { orderBy: { position: "asc" } } },
  });
  await action(page.request, "quiz", {
    quizId: intro.id,
    answers: intro.questions.map((q) => q.correct),
  });
  await page.goto("/projects/python-workshop-receipt");
  await expect(page.getByRole("heading", { name: "Guided project start" })).toBeVisible();
  await expect(page.getByText("A function names a reusable group", { exact: false })).toBeVisible();
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await page
    .getByLabel("Repository URL", { exact: true })
    .fill("https://github.com/example/disposable-course-test");
  await page
    .getByLabel("Describe your approach")
    .fill(
      "Disposable browser fixture: traced receipts, tested invalid and boundary quantities and documented outputs.",
    );
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByText("Saved successfully")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Awaiting review", { exact: true })).toBeVisible();
  const admin = await browser.newContext();
  await register(admin.request, true);
  const adminPage = await admin.newPage();
  await adminPage.goto("/admin/learning-reviews");
  await adminPage.setViewportSize({ width: 390, height: 844 });
  expect(
    await adminPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
  const entry = adminPage.locator(".card").filter({
    has: adminPage.getByRole("heading", {
      name: "Workshop booking receipt — Course Learner",
      exact: true,
    }),
  });
  await entry
    .getByLabel("Specific feedback against the rubric")
    .fill(
      "Disposable fixture: boundary tests, integer cents and README evidence meet all rubric items.",
    );
  await entry.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(entry).toHaveCount(0);
  await admin.close();
  const saved = await page.context().storageState();
  const returned = await browser.newContext({
    storageState: saved,
    viewport: { width: 390, height: 844 },
  });
  const mobile = await returned.newPage();
  await mobile.goto("/courses/python-foundations");
  await expect(mobile.getByText(/100% of published requirements/)).toBeVisible();
  await expect(mobile.getByText("Course in development", { exact: true })).toBeVisible();
  expect(
    await db.certificate.count({ where: { userId: learner.id, courseId: "python-foundations" } }),
  ).toBe(0);
  await mobile.goto("/learn/python-foundations/python-values-assignment");
  expect(
    await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
  await mobile.screenshot({ path: ".local/course-mobile.png", fullPage: true });
  await mobile.goto("/projects/python-workshop-receipt");
  await expect(mobile.getByRole("heading", { name: "Guided project start" })).toBeVisible();
  expect(
    await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
  await returned.close();
});
test("Java continuation: public payloads omit keys, own progress is private, review and publishing are authorized", async ({
  page,
  browser,
}) => {
  expect((await page.request.get("/api/learning/java-programming")).status()).toBe(401);
  const user = await register(page.request);
  expect((await page.request.get("/api/learning/java-programming")).status()).toBe(403);
  await action(page.request, "enroll", { courseId: "java-programming" });
  const response = await page.request.get("/api/learning/java-programming?userId=other");
  const text = await response.text();
  expect(response.ok()).toBe(true);
  for (const secret of [
    "acceptedAnswers",
    "referenceSolution",
    "answerKey",
    '"correct"',
    '"explanation"',
  ])
    expect(text).not.toContain(secret);
  const course = JSON.parse(text);
  expect(course.course.modules[0].lessons).toHaveLength(4);
  expect(course.progress.done).toBe(0);
  await page.goto("/learn/java-programming/java-values-values");
  await expect(
    page.getByRole("heading", { name: "Compile a program and model values" }),
  ).toBeVisible();
  const draft = await action(page.request, "exercise", {
    exerciseId: "java-values-decisions-exercise-2",
    source:
      'static boolean eligible(String role, int count, int seats) { return "student".equals(role) && count >= 1 && count <= seats; }',
    answer: "",
    submit: true,
    requestId: randomUUID(),
  });
  expect(draft.status).toBe("PENDING_REVIEW");
  for (const [name, data] of [
    [
      "admin-exercise-review",
      { id: draft.id, passed: true, feedback: "I cannot approve my own work as a student." },
    ],
    ["admin-module-status", { id: "java-values", status: "DRAFT" }],
  ] as const)
    expect((await page.request.post("/api/actions/" + name, { headers, data })).status()).toBe(403);
  const other = await browser.newContext();
  await register(other.request);
  await action(other.request, "enroll", { courseId: "java-programming" });
  const otherData = await (
    await other.request.get("/api/learning/java-programming?userId=" + user.id)
  ).json();
  expect(
    otherData.course.modules[0].lessons.flatMap((l: { exercises: { submissions: unknown[] }[] }) =>
      l.exercises.flatMap((e) => e.submissions),
    ),
  ).toEqual([]);
  await other.close();
  const admin = await browser.newContext();
  await register(admin.request, true);
  await action(admin.request, "admin-exercise-review", {
    id: draft.id,
    passed: true,
    feedback: "Valid null-safe comparison and inclusive boundaries; fixture code reviewed as text.",
  });
  expect(
    (
      await page.request.post("/api/actions/exercise-solution", {
        headers,
        data: { exerciseId: "java-values-decisions-exercise-2" },
      })
    ).ok(),
  ).toBe(true);
  await action(admin.request, "admin-module-status", { id: "java-values", status: "REVIEW" });
  try {
    expect((await page.request.get("/api/learning/java-programming")).ok()).toBe(true);
    const unpublished = await (await page.request.get("/api/learning/java-programming")).json();
    expect(unpublished.course.modules).toEqual([]);
    await action(admin.request, "admin-module-status", { id: "java-values", status: "PUBLISHED" });
  } finally {
    await db.module.update({ where: { id: "java-values" }, data: { status: "PUBLISHED" } });
    await db.lesson.updateMany({
      where: { moduleId: "java-values" },
      data: { status: "PUBLISHED" },
    });
    await admin.close();
  }
  await page.goto("/courses/roadmap");
  await expect(page.getByRole("heading", { name: "Course expansion roadmap" })).toBeVisible();
  await expect(page.getByText("C Programming — Draft outline; no lessons published")).toBeVisible();
});
