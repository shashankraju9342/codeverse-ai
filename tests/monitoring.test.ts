import "dotenv/config";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { afterEach, expect, it, vi } from "vitest";
import { apiFailure } from "../server/observability";
import { AppError } from "../server/errors";
import { db } from "../server/db";
import { GET as health } from "../app/api/health/route";
import { runExpirationBatch } from "../server/maintenance";
import { onRequestError } from "../instrumentation";
afterEach(() => vi.restoreAllMocks());
it("reports an actual refused PostgreSQL connection without exposing its URL", () => {
  const child = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "--input-type=module",
      "-e",
      `import {GET} from './app/api/health/route.ts';import {db} from './server/db.ts';const response=await GET();console.log(response.status);await db.$disconnect();`,
    ],
    {
      encoding: "utf8",
      timeout: 20000,
      env: {
        ...process.env,
        DATABASE_URL: "postgresql://fixture:PRIVATE_SECRET@127.0.0.1:1/codeverse_refused",
        MIGRATION_DATABASE_URL: "",
        APP_ENV: "development",
      },
    },
  );
  expect(child.status).toBe(0);
  expect(child.stdout.trim()).toBe("503");
  expect(child.stderr).toContain("DATABASE_UNAVAILABLE");
  expect(child.stderr).not.toContain("PRIVATE_SECRET");
});
it("classifies unauthorized/invalid requests as warnings with correlation IDs and no private error payload", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const id = randomUUID();
  const response = apiFailure(new AppError(403, "Access denied"), id);
  expect(response.status).toBe(403);
  expect(response.headers.get("X-Request-ID")).toBe(id);
  expect(JSON.parse(warn.mock.calls[0][0])).toMatchObject({
    level: "warn",
    requestId: id,
    status: 403,
  });
  expect(error).not.toHaveBeenCalled();
  const failed = apiFailure(new Error("password=PRIVATE_DATABASE_SECRET"), id);
  expect(failed.status).toBe(500);
  expect(JSON.stringify(error.mock.calls)).not.toContain("PRIVATE_DATABASE_SECRET");
  expect(await failed.text()).not.toContain("PRIVATE_DATABASE_SECRET");
});
it("health emits a sanitized database-failure event and 503", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(db, "$queryRaw").mockRejectedValueOnce(new Error("postgres://private:secret@host"));
  const response = await health();
  expect(response.status).toBe(503);
  expect(JSON.parse(logged.mock.calls[0][0])).toMatchObject({
    event: "database-unavailable",
    level: "error",
    status: 503,
  });
  expect(JSON.stringify(logged.mock.calls)).not.toContain("secret@");
});
it("a malformed due fixture is reported as a failed scheduled attempt, retained and retried", async () => {
  const id = `monitor-${randomUUID()}`;
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  await db.user.create({ data: { id, name: "Monitor fixture", email: `${id}@example.test` } });
  try {
    const attempt = await db.gateTestAttempt.create({
      data: {
        userId: id,
        testId: "demo-timer",
        snapshot: { invalid: "PRIVATE_DATA" },
        expiresAt: new Date(Date.now() - 60000),
      },
    });
    const result = await runExpirationBatch(200);
    expect(result.failed).toBeGreaterThan(0);
    expect(
      (await db.gateTestAttempt.findUniqueOrThrow({ where: { id: attempt.id } })).submittedAt,
    ).toBeNull();
    expect(
      (await db.maintenanceJob.findUniqueOrThrow({ where: { id: "gate-expiration" } })).failed,
    ).toBeGreaterThan(0);
    expect(JSON.stringify(logged.mock.calls)).toContain("gate-expiration-attempt");
    expect(JSON.stringify(logged.mock.calls)).not.toContain("PRIVATE_DATA");
  } finally {
    await db.user.delete({ where: { id } });
    await runExpirationBatch(200);
  }
});
it("reports unhandled request and process errors without logging secrets and exits failed processes", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  await onRequestError(
    new Error("PRIVATE_TOKEN"),
    { path: "/reset-password?token=PRIVATE_TOKEN", method: "GET", headers: {} },
    {
      routerKind: "App Router",
      routePath: "/reset-password",
      routeType: "render",
      renderSource: "react-server-components",
      revalidateReason: undefined,
    },
  );
  expect(JSON.stringify(logged.mock.calls)).toContain("unhandled-request-error");
  expect(JSON.stringify(logged.mock.calls)).not.toContain("PRIVATE_TOKEN");
  for (const failure of [
    'throw new Error("PRIVATE_TOKEN")',
    'Promise.reject(new Error("PRIVATE_TOKEN"))',
  ]) {
    const process = spawnSync(
      globalThis.process.execPath,
      [
        "--import",
        "tsx",
        "--input-type=module",
        "-e",
        `import {observeProcessErrors} from './server/process-monitor.ts';observeProcessErrors();${failure}`,
      ],
      { encoding: "utf8" },
    );
    expect(process.status).toBe(1);
    expect(process.stderr).toContain("PROCESS_FATAL");
    expect(process.stderr).not.toContain("PRIVATE_TOKEN");
  }
});
