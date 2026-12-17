import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import * as childProcess from "node:child_process";
import { executeRemote } from "../services/execution";

vi.mock("node:child_process", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:child_process")>();
  return { ...actual, spawn: vi.fn(actual.spawn) };
});

beforeEach(() => {
  vi.mocked(childProcess.spawn).mockReset();
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("PISTON_API_URL", undefined);
  vi.stubEnv("EXECUTION_BACKEND", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Multi-language execution engine", () => {
  it.each(["python", "java"])("never runs %s on the application host", async (languageId) => {
    const result = await executeRemote({ languageId, source: "print('hello')" });
    expect(result.status).toBe("UNAVAILABLE");
    expect(childProcess.spawn).not.toHaveBeenCalled();
  });

  it("handles unsupported languages with clear guidance when Piston is not set", async () => {
    const result = await executeRemote({
      languageId: "bash",
      source: "echo 'hello'",
    });

    expect(result.status).toBe("UNAVAILABLE");
    expect(result.stderr).toContain("requires an isolated compiler service");
  });
});

describe("Production execution isolation", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    vi.mocked(childProcess.spawn).mockImplementation(() => {
      throw new Error("Production must never spawn host subprocesses");
    });
  });

  it.each([{ run: {} }, { run: { code: 0, stdout: "", status: "OL" } }])(
    "does not accept a missing exit status or provider output-limit failure",
    async (payload) => {
      vi.stubEnv("PISTON_API_URL", "https://compiler.example.test/api/v2");
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload))));
      expect((await executeRemote({ languageId: "python", source: "" })).status).toBe("FAILED");
    },
  );

  it.each([
    ["python", undefined],
    ["java", undefined],
    ["python", ""],
    ["java", ""],
  ])("rejects %s when PISTON_API_URL is %s", async (languageId, apiUrl) => {
    vi.stubEnv("PISTON_API_URL", apiUrl);

    const result = await executeRemote({ languageId, source: "" });

    expect(result).toEqual({
      executionId: expect.any(String),
      status: "UNAVAILABLE",
      stdout: "",
      stderr: expect.stringContaining("requires an isolated compiler service"),
      compilerErrors: "",
      exitCode: null,
      durationMs: 0,
      runtimeVersion: null,
    });
    expect(childProcess.spawn).not.toHaveBeenCalled();
  });

  it.each(["python", "java"])(
    "runs %s through the configured remote service",
    async (languageId) => {
      vi.stubEnv("PISTON_API_URL", "https://compiler.example.test/api/v2");
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        body: new Response(
          JSON.stringify({ language: languageId, run: { stdout: "remote output", code: 0 } }),
        ).body,
      });
      vi.stubGlobal("fetch", fetchMock);

      const result = await executeRemote({ languageId, source: "source code", stdin: "input" });

      expect(result.status).toBe("SUCCEEDED");
      expect(result.stdout).toBe("remote output");
      expect(fetchMock).toHaveBeenCalledWith(
        "https://compiler.example.test/api/v2/execute",
        expect.objectContaining({
          method: "POST",
          body: expect.any(String),
        }),
      );
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
        language: languageId,
        files: [expect.objectContaining({ content: "source code" })],
        stdin: "input",
      });
      expect(childProcess.spawn).not.toHaveBeenCalled();
    },
  );

  it.each(["python", "java"])(
    "does not fall back to local %s when the remote service fails",
    async (languageId) => {
      vi.stubEnv("PISTON_API_URL", "https://compiler.example.test/api/v2");
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Service unavailable")));

      const result = await executeRemote({ languageId, source: "" });

      expect(result.status).toBe("FAILED");
      expect(result.stderr).toContain("Could not reach execution service");
      expect(childProcess.spawn).not.toHaveBeenCalled();
    },
  );
});
