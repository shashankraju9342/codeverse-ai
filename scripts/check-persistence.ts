import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { hashPassword } from "better-auth/crypto";
import { db } from "../server/db";
import { enroll, completeLesson, submitQuiz } from "../server/learning";
import { submitExercise } from "../server/course-exercises";
import { startTest, saveTest, submitTest, type SnapshotQuestion } from "../server/gate";

const environment = process.env.APP_ENV;
assert(
  ["development", "staging"].includes(environment ?? ""),
  "Only run against dedicated local validation databases.",
);
const file = `.local/native/persistence-${environment}.json`;
async function snapshot(userId: string) {
  return JSON.parse(
    JSON.stringify(
      await db.user.findUniqueOrThrow({
        where: { id: userId },
        include: {
          accounts: true,
          profile: true,
          enrollments: { orderBy: { id: "asc" } },
          progress: { orderBy: { id: "asc" } },
          exerciseSubmissions: { orderBy: { id: "asc" } },
          quizAttempts: { orderBy: { id: "asc" } },
          submissions: { orderBy: { id: "asc" } },
          testAttempts: { orderBy: { id: "asc" } },
        },
      }),
    ),
  );
}
try {
  if (process.argv[2] === "prepare") {
    const userId = `persistence-${randomUUID()}`;
    const password = randomBytes(24).toString("base64url");
    const email = `${userId}@example.test`;
    await db.user.create({
      data: {
        id: userId,
        name: "Synthetic persistence checkpoint",
        email,
        emailVerified: true,
        role: "STUDENT",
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
    await enroll(userId, "python-foundations");
    await completeLesson(userId, "python-foundations-1");
    const exercises = await db.courseExercise.findMany({
      where: { lessonId: "python-values-assignment", required: true },
    });
    assert.equal(exercises.length, 2);
    for (const exercise of exercises)
      await submitExercise(
        userId,
        exercise.id,
        "",
        exercise.acceptedAnswers[0],
        true,
        randomUUID(),
      );
    await completeLesson(userId, "python-values-assignment");
    const quiz = await db.quiz.findUniqueOrThrow({
      where: { id: "python-values-quiz" },
      include: { questions: { orderBy: { position: "asc" } } },
    });
    await submitQuiz(
      userId,
      quiz.id,
      quiz.questions.map((q) =>
        q.kind === "MSQ"
          ? (q.answerKey as number[])
          : q.kind === "NUMERIC"
            ? (q.answerKey as { value: number }).value
            : !q.options.length
              ? (q.answerKey as string[])[0]
              : q.correct,
      ),
    );
    await db.projectSubmission.create({
      data: {
        userId,
        projectId: "python-workshop-receipt",
        description: "Synthetic saved project draft for restart verification.",
        milestones: [0],
      },
    });
    for (const testId of ["diagnostic", "mixed-practice"]) {
      const attempt = await startTest(userId, testId);
      const question = (attempt.snapshot as unknown as SnapshotQuestion[])[0];
      await saveTest(
        userId,
        attempt.id,
        {
          [question.id]: {
            answer: question.type === "NAT" ? question.numericAnswer : question.correctOptions,
            timeSeconds: 21,
          },
        },
        [question.id],
        attempt.version,
        [question.id],
      );
      if (testId === "mixed-practice") {
        const result = await submitTest(userId, attempt.id);
        assert.equal(result.score, question.marks);
      }
    }
    await mkdir(".local/native", { recursive: true });
    await writeFile(
      file,
      JSON.stringify({ userId, email, password, snapshot: await snapshot(userId) }),
      { mode: 0o600 },
    );
    console.log(
      `${environment}: stored account, role, enrollment, progress, active saved answers and submitted result. Restart the backend/database, then run verify.`,
    );
  } else if (process.argv[2] === "verify") {
    const fixture = JSON.parse(await readFile(file, "utf8"));
    assert(
      JSON.stringify(await snapshot(fixture.userId)) === JSON.stringify(fixture.snapshot),
      "Persisted application records changed after restart.",
    );
    const origin = process.env.NEXT_PUBLIC_APP_URL!;
    assert.equal((await fetch(`${origin}/api/health`)).status, 200);
    const login = await fetch(`${origin}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email: fixture.email, password: fixture.password }),
    });
    assert.equal(login.status, 200, "Existing verified fixture must authenticate.");
    const cookies = login.headers.getSetCookie();
    assert(
      cookies.some((value) => /httponly/i.test(value) && /samesite=lax/i.test(value)),
      "Session cookie must be HttpOnly and SameSite=Lax.",
    );
    const cookie = cookies.map((value) => value.split(";")[0]).join("; ");
    const session = await fetch(`${origin}/api/auth/get-session`, { headers: { Cookie: cookie } });
    assert.equal((await session.json()).user.id, fixture.userId);
    const finished = fixture.snapshot.testAttempts.find(
      (attempt: { submittedAt: string | null }) => attempt.submittedAt,
    );
    for (const [action, body] of [
      ["enroll", { courseId: "python-foundations" }],
      ["test-submit", { id: finished.id }],
    ] as const) {
      const response = await fetch(`${origin}/api/actions/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin, Cookie: cookie },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, 200, `Authenticated ${action} must remain idempotent.`);
    }
    assert(
      JSON.stringify(await snapshot(fixture.userId)) === JSON.stringify(fixture.snapshot),
      "Idempotent API retries must preserve the stored checkpoint.",
    );
    for (const path of [
      "/courses/python-foundations",
      "/dashboard",
      "/my-learning",
      "/api/learning/python-foundations",
      "/gate/analytics",
      `/gate/results/${finished.id}`,
    ]) {
      const response = await fetch(`${origin}${path}`, {
        headers: { Cookie: cookie },
        redirect: "manual",
      });
      assert.equal(response.status, 200, `${path} must load`);
    }
    for (const [requestOrigin, requestCookie, status] of [
      [origin, "", 401],
      ["https://untrusted.example", cookie, 403],
    ] as const) {
      const response = await fetch(`${origin}/api/actions/enroll`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: requestOrigin,
          Cookie: requestCookie,
        },
        body: JSON.stringify({ courseId: "python-foundations" }),
      });
      assert.equal(response.status, status);
      assert.equal(response.headers.get("access-control-allow-origin"), null);
    }
    console.log(
      `${environment}: restart persistence and HTTP authentication/session/course/dashboard/result/origin/anonymous-access checks passed.`,
    );
  } else throw new Error("Use prepare or verify.");
} finally {
  await db.$disconnect();
}
