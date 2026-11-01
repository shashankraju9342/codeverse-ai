import { spawn } from "node:child_process";
import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { limits, type ExecutionResult } from "@/lib/ide/languages";

export interface RemoteExecutionProvider {
  run(input: {
    language: "python" | "java" | "c" | "cpp" | string;
    source: string;
    stdin?: string;
    tests?: { stdin: string; expected: string }[];
  }): Promise<ExecutionResult>;
}

// Minimal safe environment passed to user-code child processes - no secrets or API keys
const safeEnv: NodeJS.ProcessEnv = {
  NODE_ENV: process.env.NODE_ENV ?? "development",
  PATH: process.env.PATH ?? "",
  SystemRoot: process.env.SystemRoot ?? "",
  TEMP: process.env.TEMP ?? "",
  TMP: process.env.TMP ?? "",
  HOME: process.env.USERPROFILE ?? process.env.HOME ?? "",
  USERPROFILE: process.env.USERPROFILE ?? "",
};

async function executeViaPiston(
  apiUrl: string,
  languageId: string,
  source: string,
  stdin: string,
  executionId: string,
): Promise<ExecutionResult> {
  const started = performance.now();
  const endpoint = apiUrl.replace(/\/$/, "") + "/execute";

  const pistonLangMap: Record<string, string> = {
    python: "python",
    java: "java",
    c: "c",
    cpp: "c++",
    javascript: "javascript",
    typescript: "typescript",
    csharp: "csharp",
    go: "go",
    rust: "rust",
    ruby: "ruby",
    php: "php",
  };

  const targetLang = pistonLangMap[languageId] ?? languageId;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), limits.wallMs + 5000);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language: targetLang,
        version: "*",
        files: [{ name: `main.${languageId === "java" ? "java" : "txt"}`, content: source }],
        stdin,
        run_timeout: limits.wallMs,
      }),
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const text = await response.text();
      return {
        executionId,
        status: "FAILED",
        stdout: "",
        stderr: `Piston execution service error: ${response.status} ${text.slice(0, 300)}`,
        compilerErrors: "",
        exitCode: 1,
        durationMs: Math.round(performance.now() - started),
        runtimeVersion: "Piston Remote Runner",
      };
    }

    const data = await response.json();
    const compile = data.compile ?? {};
    const run = data.run ?? {};

    const compileError = compile.stderr || (compile.code !== 0 ? compile.output : "");
    const runStdout = (run.stdout ?? "").slice(0, limits.outputBytes);
    const runStderr = (run.stderr ?? "").slice(0, limits.outputBytes);
    const exitCode = typeof run.code === "number" ? run.code : compile.code ?? 0;

    const status: ExecutionResult["status"] =
      run.signal === "SIGKILL" || run.signal === "SIGTERM"
        ? "TIMED_OUT"
        : compileError || exitCode !== 0
          ? "FAILED"
          : "SUCCEEDED";

    return {
      executionId,
      status,
      stdout: runStdout,
      stderr: runStderr,
      compilerErrors: compileError ? compileError.slice(0, limits.outputBytes) : "",
      exitCode,
      durationMs: Math.round(performance.now() - started),
      runtimeVersion: `${data.language ?? targetLang} ${data.version ?? ""}`.trim(),
    };
  } catch (err: unknown) {
    clearTimeout(timeout);
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return {
      executionId,
      status: isTimeout ? "TIMED_OUT" : "FAILED",
      stdout: "",
      stderr: isTimeout
        ? "Remote execution timed out."
        : `Could not reach execution service: ${err instanceof Error ? err.message : "Network error"}`,
      compilerErrors: "",
      exitCode: isTimeout ? null : 1,
      durationMs: Math.round(performance.now() - started),
      runtimeVersion: "Piston Remote Runner",
    };
  }
}

async function executeLocalPython(
  source: string,
  stdin: string,
  executionId: string,
): Promise<ExecutionResult> {
  const started = performance.now();
  const runDir = path.resolve(".local/runner-tmp", executionId);
  await mkdir(runDir, { recursive: true });
  const scriptPath = path.join(runDir, "main.py");
  await writeFile(scriptPath, source, "utf8");

  return new Promise<ExecutionResult>((resolve) => {
    let stdout = "";
    let stderr = "";
    let killed = false;

    const child = spawn("python", ["-u", scriptPath], {
      cwd: runDir,
      env: safeEnv,
      windowsHide: true,
    });

    const timer = setTimeout(() => {
      killed = true;
      child.kill("SIGKILL");
    }, limits.wallMs);

    child.stdout.on("data", (chunk: Buffer) => {
      if (stdout.length < limits.outputBytes) {
        stdout += chunk.toString("utf8");
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < limits.outputBytes) {
        stderr += chunk.toString("utf8");
      }
    });

    if (stdin) {
      child.stdin.write(stdin);
    }
    child.stdin.end();

    child.on("close", async (code) => {
      clearTimeout(timer);
      try {
        await rm(runDir, { recursive: true, force: true });
      } catch {
        // Ignored directory cleanup error
      }

      const durationMs = Math.round(performance.now() - started);

      if (killed) {
        return resolve({
          executionId,
          status: "TIMED_OUT",
          stdout: stdout.slice(0, limits.outputBytes),
          stderr: "Execution timed out (3s limit reached).",
          compilerErrors: "",
          exitCode: null,
          durationMs,
          runtimeVersion: "Python (Sandboxed Host Runner)",
        });
      }

      const isSyntax = /SyntaxError:/.test(stderr);
      const isFailed = (code ?? 0) !== 0;

      resolve({
        executionId,
        status: isFailed ? "FAILED" : "SUCCEEDED",
        stdout: stdout.slice(0, limits.outputBytes),
        stderr: isSyntax ? "" : stderr.slice(0, limits.outputBytes),
        compilerErrors: isSyntax ? stderr.slice(0, limits.outputBytes) : "",
        exitCode: code ?? (isFailed ? 1 : 0),
        durationMs,
        runtimeVersion: "Python (Sandboxed Host Runner)",
      });
    });

    child.on("error", async (err) => {
      clearTimeout(timer);
      try {
        await rm(runDir, { recursive: true, force: true });
      } catch {}

      resolve({
        executionId,
        status: "FAILED",
        stdout: "",
        stderr: `Python runtime error: ${err.message}`,
        compilerErrors: "",
        exitCode: 1,
        durationMs: Math.round(performance.now() - started),
        runtimeVersion: "Python",
      });
    });
  });
}

async function executeLocalJava(
  source: string,
  stdin: string,
  executionId: string,
): Promise<ExecutionResult> {
  const started = performance.now();
  const runDir = path.resolve(".local/runner-tmp", executionId);
  await mkdir(runDir, { recursive: true });

  const classMatch = source.match(/public\s+class\s+([A-Za-z0-9_]+)/);
  const className = classMatch ? classMatch[1] : "Main";
  const sourcePath = path.join(runDir, `${className}.java`);
  await writeFile(sourcePath, source, "utf8");

  return new Promise<ExecutionResult>((resolve) => {
    let stdout = "";
    let stderr = "";
    let killed = false;

    const child = spawn("java", [sourcePath], {
      cwd: runDir,
      env: safeEnv,
      windowsHide: true,
    });

    const timer = setTimeout(() => {
      killed = true;
      child.kill("SIGKILL");
    }, limits.wallMs + 2000);

    child.stdout.on("data", (chunk: Buffer) => {
      if (stdout.length < limits.outputBytes) {
        stdout += chunk.toString("utf8");
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < limits.outputBytes) {
        stderr += chunk.toString("utf8");
      }
    });

    if (stdin) {
      child.stdin.write(stdin);
    }
    child.stdin.end();

    child.on("close", async (code) => {
      clearTimeout(timer);
      try {
        await rm(runDir, { recursive: true, force: true });
      } catch {}

      const durationMs = Math.round(performance.now() - started);

      if (killed) {
        return resolve({
          executionId,
          status: "TIMED_OUT",
          stdout: stdout.slice(0, limits.outputBytes),
          stderr: "Execution timed out (5s limit reached).",
          compilerErrors: "",
          exitCode: null,
          durationMs,
          runtimeVersion: "Java (Sandboxed Host Runner)",
        });
      }

      const isCompileError = /error:|\.java:\d+: error/i.test(stderr);
      const isFailed = (code ?? 0) !== 0;

      resolve({
        executionId,
        status: isFailed ? "FAILED" : "SUCCEEDED",
        stdout: stdout.slice(0, limits.outputBytes),
        stderr: isCompileError ? "" : stderr.slice(0, limits.outputBytes),
        compilerErrors: isCompileError ? stderr.slice(0, limits.outputBytes) : "",
        exitCode: code ?? (isFailed ? 1 : 0),
        durationMs,
        runtimeVersion: "Java (Sandboxed Host Runner)",
      });
    });

    child.on("error", async (err) => {
      clearTimeout(timer);
      try {
        await rm(runDir, { recursive: true, force: true });
      } catch {}

      resolve({
        executionId,
        status: "FAILED",
        stdout: "",
        stderr: `Java runtime error: ${err.message}`,
        compilerErrors: "",
        exitCode: 1,
        durationMs: Math.round(performance.now() - started),
        runtimeVersion: "Java",
      });
    });
  });
}

export async function executeRemote(input: {
  languageId: string;
  source: string;
  stdin?: string;
}): Promise<ExecutionResult> {
  const executionId = crypto.randomUUID();
  const stdin = input.stdin ?? "";

  if (process.env.PISTON_API_URL) {
    return executeViaPiston(process.env.PISTON_API_URL, input.languageId, input.source, stdin, executionId);
  }

  if (input.languageId === "python") {
    return executeLocalPython(input.source, stdin, executionId);
  }

  if (input.languageId === "java") {
    return executeLocalJava(input.source, stdin, executionId);
  }

  return {
    executionId,
    status: "UNAVAILABLE",
    stdout: "",
    stderr: `${input.languageId.toUpperCase()} execution requires an isolated compiler service. Configure PISTON_API_URL in your environment.`,
    compilerErrors: "",
    exitCode: null,
    durationMs: 0,
    runtimeVersion: null,
  };
}

export const defaultExecutionProvider: RemoteExecutionProvider = {
  async run({ language, source, stdin }) {
    return executeRemote({ languageId: language, source, stdin });
  },
};

