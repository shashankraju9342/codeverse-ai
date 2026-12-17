import { spawn } from "node:child_process";
import crypto from "node:crypto";
import { limits, type ExecutionResult } from "@/lib/ide/languages";

/** No host files, credentials, network, elevated privileges, or writable root. */
async function executeDockerPython(
  source: string,
  stdin: string,
  executionId: string,
): Promise<ExecutionResult> {
  const start = performance.now();
  const name = `codeverse-run-${executionId}`;
  return new Promise((resolve) => {
    let stdout = Buffer.alloc(0),
      stderr = Buffer.alloc(0);
    let stopped: "TIMED_OUT" | "FAILED" | undefined;
    let settled = false;
    const child = spawn(
      "docker",
      [
        "run",
        "--rm",
        "--pull=never",
        "--name",
        name,
        "--network=none",
        "--read-only",
        "--memory=128m",
        "--memory-swap=128m",
        "--cpus=0.5",
        "--pids-limit=32",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "--user=65534:65534",
        "--ulimit",
        "nofile=64:64",
        "--ulimit",
        "cpu=3:3",
        "--tmpfs",
        "/tmp:rw,noexec,nosuid,size=16m",
        "-i",
        process.env.PYTHON_RUNNER_IMAGE || "python:3.12-slim",
        "python",
        "-I",
        "-u",
        "-c",
        source,
      ],
      { windowsHide: true, shell: false, stdio: ["pipe", "pipe", "pipe"] },
    );
    const stop = (status: "TIMED_OUT" | "FAILED") => {
      if (stopped) return;
      stopped = status;
      // Kill the container, not just its CLI; descendants cannot outlive a timed-out run.
      const cleanup = spawn("docker", ["rm", "-f", name], {
        windowsHide: true,
        stdio: "ignore",
        timeout: 5000,
      });
      cleanup.on("error", () => {});
      cleanup.on("close", () => child.kill());
    };
    // Includes container startup. CPU is separately capped at 3 seconds in the container.
    const timer = setTimeout(() => stop("TIMED_OUT"), 5000);
    const finish = (code: number | null, error?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        executionId,
        status: stopped ?? (code === 0 && !error ? "SUCCEEDED" : "FAILED"),
        stdout: stdout.toString("utf8"),
        stderr:
          error ??
          (stopped === "TIMED_OUT"
            ? "Execution exceeded the 5-second wall limit."
            : stopped
              ? "Execution exceeded the output limit."
              : stderr.toString("utf8")),
        compilerErrors: "",
        exitCode: code,
        durationMs: Math.round(performance.now() - start),
        runtimeVersion: "Python 3.12 · isolated container",
      });
    };
    child.stdout.on("data", (chunk: Buffer) => {
      if (stopped) return;
      stdout = Buffer.concat([stdout, chunk]).subarray(0, limits.outputBytes - stderr.length);
      if (stdout.length + stderr.length >= limits.outputBytes) stop("FAILED");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      if (stopped) return;
      stderr = Buffer.concat([stderr, chunk]).subarray(0, limits.outputBytes - stdout.length);
      if (stdout.length + stderr.length >= limits.outputBytes) stop("FAILED");
    });
    child.stdin.on("error", () => {});
    child.stdin.end(stdin);
    child.on("error", () =>
      finish(
        null,
        "Isolated Docker runner unavailable. Ask an administrator to configure execution.",
      ),
    );
    child.on("close", (code) => finish(code));
  });
}

export interface RemoteExecutionProvider {
  run(input: {
    language: "python" | "java" | "c" | "cpp" | string;
    source: string;
    stdin?: string;
    tests?: { stdin: string; expected: string }[];
  }): Promise<ExecutionResult>;
}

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
        run_cpu_time: limits.wallMs,
        compile_timeout: limits.wallMs,
        compile_memory_limit: 256 * 1024 * 1024,
        run_memory_limit: 128 * 1024 * 1024,
      }),
    });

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

    const reader = response.body?.getReader();
    if (!reader) throw new Error("Missing execution response");
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.length;
        if (bytes > 256000) throw new Error("Execution response exceeded limit");
        chunks.push(value);
      }
    } finally {
      await reader.cancel();
    }
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const compile = data.compile ?? {};
    const run = data.run ?? {};

    const compileError = compile.stderr || (compile.code !== 0 ? compile.output : "");
    const runStdout = (run.stdout ?? "").slice(0, limits.outputBytes);
    const runStderr = (run.stderr ?? "").slice(0, limits.outputBytes);
    const exitCode = typeof run.code === "number" ? run.code : (compile.code ?? 0);

    const status: ExecutionResult["status"] =
      run.status === "TO" || run.signal === "SIGKILL" || run.signal === "SIGTERM"
        ? "TIMED_OUT"
        : !data.run ||
            typeof run.code !== "number" ||
            run.status ||
            run.signal ||
            compileError ||
            exitCode !== 0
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
  } finally {
    clearTimeout(timeout);
  }
}

export async function executeRemote(input: {
  languageId: string;
  source: string;
  stdin?: string;
}): Promise<ExecutionResult> {
  const executionId = crypto.randomUUID();
  const stdin = input.stdin ?? "";

  if (process.env.PISTON_API_URL) {
    return executeViaPiston(
      process.env.PISTON_API_URL,
      input.languageId,
      input.source,
      stdin,
      executionId,
    );
  }

  if (process.env.EXECUTION_BACKEND === "docker" && input.languageId === "python") {
    return executeDockerPython(input.source, stdin, executionId);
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
