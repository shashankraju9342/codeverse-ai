import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { db } from "../server/db";

const environment = process.env.APP_ENV;
const origin = process.env.NEXT_PUBLIC_APP_URL!;
assert(["development", "staging"].includes(environment ?? ""));
assert(["localhost", "127.0.0.1"].includes(new URL(origin).hostname));
const isolated = new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_");
const file = `.local/native/day2-${environment}${isolated ? "-restore" : ""}.json`;
const mailbox =
  environment === "staging" ? ".local/mailbox-staging.ndjson" : ".local/mailbox.ndjson";
async function request(path: string, body?: object, cookie = "") {
  return fetch(new URL(path, origin), {
    method: body ? "POST" : "GET",
    redirect: "manual",
    headers: { Origin: origin, "Content-Type": "application/json", Cookie: cookie },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
async function mail(email: string, kind: string) {
  const rows = (await readFile(mailbox, "utf8"))
    .trim()
    .split("\n")
    .map((row) => JSON.parse(row));
  const match = rows.filter((row) => row.to === email && row.subject.includes(kind)).at(-1);
  assert(match, "Expected local test mail");
  return new URL(match.text.match(/https?:\/\/\S+/)[0]);
}
const cookies = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
try {
  if (process.argv[2] === "prepare") {
    const email = `day2-restart-${randomUUID()}@example.test`;
    const oldPassword = randomBytes(24).toString("base64url");
    const password = randomBytes(24).toString("base64url");
    assert.equal(
      (
        await request("/api/auth/sign-up/email", {
          name: "Day 2 restart checkpoint",
          email,
          password: oldPassword,
        })
      ).status,
      200,
    );
    assert.equal(
      (await request("/api/auth/sign-in/email", { email, password: oldPassword })).status,
      403,
    );
    const verification = await mail(email, "Verify");
    const verified = await request(verification.href);
    assert.equal(verified.status, 302);
    assert(!new URL(verified.headers.get("location")!, origin).searchParams.has("error"));
    const login = await request("/api/auth/sign-in/email", { email, password: oldPassword });
    assert.equal(login.status, 200);
    const oldCookie = cookies(login);
    assert.equal((await request("/api/auth/request-password-reset", { email })).status, 200);
    const reset = await mail(email, "Reset");
    const resetToken = reset.pathname.split("/").at(-1)!;
    assert.equal(
      (await request("/api/auth/reset-password", { token: resetToken, newPassword: password }))
        .status,
      200,
    );
    assert.equal(await (await request("/api/auth/get-session", undefined, oldCookie)).json(), null);
    const recovered = await request("/api/auth/sign-in/email", { email, password });
    assert.equal(recovered.status, 200);
    const cookie = cookies(recovered);
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    const session = await (await request("/api/auth/get-session", undefined, cookie)).json();
    const attempts: { id: string; expired: boolean }[] = [];
    for (const testId of ["demo-full-cs", "demo-workflow"]) {
      const start = await request("/api/actions/test-start", { testId }, cookie);
      assert.equal(start.status, 200);
      const id = (await start.json()).data.id;
      assert.equal(
        (
          await request(
            "/api/actions/test-save",
            {
              id,
              answers: { "demo-cs-001": { answer: [1], timeSeconds: 12 } },
              reviewIds: [],
              visitedIds: ["demo-cs-001"],
              version: 0,
            },
            cookie,
          )
        ).status,
        200,
      );
      attempts.push({ id, expired: testId === "demo-workflow" });
    }
    await mkdir(".local/native", { recursive: true });
    await writeFile(
      file,
      JSON.stringify({
        userId: user.id,
        email,
        oldPassword,
        password,
        oldCookie,
        cookie,
        sessionId: session.session.id,
        verification: verification.href,
        resetToken,
        attempts,
      }),
      { mode: 0o600 },
    );
    console.log(
      `${environment}: registered, verified, reset password, revoked old session and saved two exam attempts. Private restart checkpoint stored.`,
    );
  } else if (process.argv[2] === "expire") {
    const fixture = JSON.parse(await readFile(file, "utf8"));
    assert(fixture.email.startsWith("day2-restart-") && fixture.email.endsWith("@example.test"));
    for (const attempt of fixture.attempts.filter((item: { expired: boolean }) => item.expired))
      await db.gateTestAttempt.update({
        where: { id: attempt.id, userId: fixture.userId },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
    console.log(
      `${environment}: only the synthetic checkpoint exam deadline was advanced; run the independent worker while the backend is stopped.`,
    );
  } else if (process.argv[2] === "verify") {
    const fixture = JSON.parse(await readFile(file, "utf8"));
    const user = await db.user.findUniqueOrThrow({ where: { id: fixture.userId } });
    assert(user.emailVerified && user.role === "STUDENT");
    const session = await (
      await request("/api/auth/get-session", undefined, fixture.cookie)
    ).json();
    assert.equal(session.session.id, fixture.sessionId);
    assert.equal(session.user.id, fixture.userId);
    assert.equal(
      await (await request("/api/auth/get-session", undefined, fixture.oldCookie)).json(),
      null,
    );
    assert.equal(
      (
        await request("/api/auth/sign-in/email", {
          email: fixture.email,
          password: fixture.oldPassword,
        })
      ).status,
      401,
    );
    assert.equal(
      (
        await request("/api/auth/sign-in/email", {
          email: fixture.email,
          password: fixture.password,
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await request("/api/auth/reset-password", {
          token: fixture.resetToken,
          newPassword: fixture.password,
        })
      ).status,
      400,
    );
    assert(
      new URL(
        (await request(fixture.verification)).headers.get("location")!,
        origin,
      ).searchParams.has("error"),
    );
    for (const saved of fixture.attempts) {
      const attempt = await db.gateTestAttempt.findUniqueOrThrow({ where: { id: saved.id } });
      assert.deepEqual(attempt.answers, { "demo-cs-001": { answer: [1], timeSeconds: 12 } });
      if (saved.expired) {
        assert(attempt.submittedAt && attempt.submissionReason === "EXPIRED");
        assert.equal(attempt.score, 1);
        assert.equal(
          await db.xPTransaction.count({
            where: { userId: user.id, event: "TEST", reference: attempt.id },
          }),
          1,
        );
        assert.equal(
          (await request(`/gate/results/${attempt.id}`, undefined, fixture.cookie)).status,
          200,
        );
        assert.equal(
          (
            await request(
              "/api/actions/test-save",
              { id: attempt.id, answers: {}, reviewIds: [], visitedIds: [], version: 1 },
              fixture.cookie,
            )
          ).status,
          409,
        );
      } else {
        assert.equal(attempt.submittedAt, null);
        assert.equal(
          (await request(`/gate/mock-tests/${attempt.id}`, undefined, fixture.cookie)).status,
          200,
        );
      }
    }
    console.log(
      `${environment}: backend restart preserved verification, recovered password, session, consumed tokens, active answers and worker-finalized result; late saves denied.`,
    );
  } else throw new Error("Use prepare, expire or verify.");
} finally {
  await db.$disconnect();
}
