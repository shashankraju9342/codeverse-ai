import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { executeRemote } from "../services/execution";
import { gradeInteractive } from "../server/interactive-grading";
import { interactivePython } from "../prisma/curriculum/python/control-flow/interactive";
import { bookingTraceCode, bookingTrace } from "../lib/interactive/trace";
import { bookingSolution, vanSolution } from "./fixtures/interactive-solutions";

// Opt-in real sandbox integration; never fall back to the host interpreter.
describe.runIf(process.env.RUN_ISOLATED_EXECUTION_TESTS === "1")("real isolated Python", () => {
  beforeAll(() => {
    vi.stubEnv("EXECUTION_BACKEND", "docker");
    vi.stubEnv("PISTON_API_URL", "");
  });
  afterAll(() => vi.unstubAllEnvs());
  it("passes every public and hidden reference case and rejects boundary/state/count mutants", async () => {
    const guided = interactivePython.blocks.find((b) => b.id === "guided")!;
    const independent = interactivePython.blocks.find((b) => b.id === "independent")!;
    if (!("exerciseId" in guided) || !("exerciseId" in independent)) throw new Error("Bad fixture");
    const booking = await gradeInteractive(guided, bookingSolution, "");
    expect(booking.passed, JSON.stringify(booking)).toBe(true);
    const van = await gradeInteractive(independent, vanSolution, "");
    expect(van.passed, JSON.stringify(van)).toBe(true);
    expect(
      (await gradeInteractive(guided, bookingSolution.replace("<= remaining", "< remaining"), ""))
        .passed,
    ).toBe(false);
    expect(
      (
        await gradeInteractive(
          guided,
          bookingSolution.replace("0 < seats <= remaining", "seats <= remaining"),
          "",
        )
      ).passed,
    ).toBe(false);
    expect(
      (
        await gradeInteractive(
          independent,
          vanSolution.replace("loaded += 1", "loaded += weight"),
          "",
        )
      ).passed,
    ).toBe(false);
  }, 90000);
  it("matches authored trace states to Python line tracing and actual console output", async () => {
    const source = `import sys, json, io, contextlib
snapshots = []
def tracer(frame, event, arg):
    if frame.f_code.co_filename == "lesson.py" and event == "line" and frame.f_lineno == 4:
        snapshots.append([frame.f_locals["index"], frame.f_locals["remaining"], frame.f_locals["seats"]])
    return tracer
console = io.StringIO()
sys.settrace(tracer)
with contextlib.redirect_stdout(console):
    exec(compile(${JSON.stringify(bookingTraceCode)}, "lesson.py", "exec"), {})
sys.settrace(None)
print(json.dumps({"states": snapshots, "output": console.getvalue().splitlines()}))`;
    const result = await executeRemote({ languageId: "python", source });
    expect(result.status).toBe("SUCCEEDED");
    const actual = JSON.parse(result.stdout);
    expect(actual.states).toEqual(
      bookingTrace()
        .filter((f) => f.line === 4)
        .map((f) => [f.variables.index, f.variables.remaining, f.variables.seats]),
    );
    expect(actual.output).toEqual(bookingTrace().at(-1)?.output);
  });
  it("captures syntax errors and enforces runtime, output, memory, filesystem, network and secret boundaries", async () => {
    expect(
      (await executeRemote({ languageId: "python", source: "if True print('x')" })).status,
    ).toBe("FAILED");
    expect((await executeRemote({ languageId: "python", source: "while True: pass" })).status).toBe(
      "TIMED_OUT",
    );
    const flood = await executeRemote({
      languageId: "python",
      source: "while True: print('x' * 10000)",
    });
    expect(flood.status).toBe("FAILED");
    expect(Buffer.byteLength(flood.stdout)).toBeLessThanOrEqual(32000);
    expect(
      (await executeRemote({ languageId: "python", source: "x = bytearray(512 * 1024 * 1024)" }))
        .status,
    ).not.toBe("SUCCEEDED");
    const isolation = await executeRemote({
      languageId: "python",
      source: `import os, socket
assert os.getuid() == 65534
assert "AI_API_KEY" not in os.environ
try:
    open("/forbidden", "w").write("no")
    raise AssertionError("root writable")
except PermissionError: pass
except OSError: pass
s = socket.socket(); s.settimeout(.2)
try:
    s.connect(("1.1.1.1", 443))
    raise AssertionError("network available")
except OSError: pass
print("isolated")`,
    });
    expect(isolation.status).toBe("SUCCEEDED");
    expect(isolation.stdout.trim()).toBe("isolated");
  }, 30000);
});
