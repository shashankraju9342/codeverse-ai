import type { AssessmentBlock, Evaluation } from "@/lib/interactive/schema";
import { executeRemote } from "@/services/execution";

export const normalizeOutput = (value: string) => value.replaceAll("\r\n", "\n").trimEnd();

/** Expected values never enter the learner's process. No assertion harness can be patched. */
export async function gradeInteractive(
  block: AssessmentBlock,
  source: string,
  answer: string,
): Promise<Evaluation> {
  if (!("tests" in block)) {
    const passed = block.acceptedAnswers.some(
      (a) => normalizeOutput(a) === normalizeOutput(answer),
    );
    return {
      passed,
      outcomes: [],
      feedback: passed
        ? "Checkpoint passed. You demonstrated this concept."
        : "Not yet. Trace the state changes and try the next hint.",
    };
  }
  const outcomes: Evaluation["outcomes"] = [];
  let hiddenIndex = 0;
  for (const test of block.tests) {
    const result = await executeRemote({ languageId: block.language, source, stdin: test.stdin });
    const passed =
      result.status === "SUCCEEDED" &&
      normalizeOutput(result.stdout) === normalizeOutput(test.expected);
    outcomes.push({
      name: test.hidden ? `Hidden case ${++hiddenIndex}` : test.name,
      passed,
      status: result.status === "SUCCEEDED" ? (passed ? "PASSED" : "WRONG_OUTPUT") : result.status,
      ...(!test.hidden
        ? {
            expected: test.expected,
            actual: result.stdout || result.compilerErrors || result.stderr,
          }
        : {}),
    });
    // Infra failure and resource violations cannot earn partial mastery. Bound total runtime.
    if (result.status !== "SUCCEEDED") break;
  }
  const passed = outcomes.length === block.tests.length && outcomes.every((o) => o.passed);
  const unavailable = outcomes.some((o) => o.status === "UNAVAILABLE");
  return {
    passed,
    outcomes,
    feedback: passed
      ? "All public and hidden cases passed. Checkpoint mastered."
      : unavailable
        ? "Execution is unavailable. Your work is saved; no mastery was awarded. Try again when the runner is available."
        : "Not yet. Review the public feedback, then consider boundary and empty inputs. Hidden inputs and output are private.",
  };
}
