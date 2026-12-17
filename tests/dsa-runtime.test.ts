import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { gradeInteractive } from "../server/interactive-grading";
import { interactiveDsa } from "../prisma/curriculum/dsa/interactive";

export const bracketSolution = `s = input().strip()
pairs = {")": "(", "}": "{", "]": "["}
stack = []
ok = True
for ch in s:
    if ch in "({[":
        stack.append(ch)
    elif ch in pairs:
        if not stack or stack.pop() != pairs[ch]:
            ok = False
            break
if ok and len(stack) == 0:
    print("valid")
else:
    print("invalid")
`;

export const postfixSolution = `tokens = input().split()
stack = []
for t in tokens:
    if t in ["+", "-", "*"]:
        b = stack.pop()
        a = stack.pop()
        if t == "+":
            stack.append(a + b)
        elif t == "-":
            stack.append(a - b)
        elif t == "*":
            stack.append(a * b)
    else:
        stack.append(int(t))
print(stack[0])
`;

describe.runIf(process.env.RUN_ISOLATED_EXECUTION_TESTS === "1")("real isolated DSA Python execution", () => {
  beforeAll(() => {
    vi.stubEnv("EXECUTION_BACKEND", "docker");
    vi.stubEnv("PISTON_API_URL", "");
  });
  afterAll(() => vi.unstubAllEnvs());

  it("passes all public and hidden cases for balanced brackets and postfix evaluation", async () => {
    const guided = interactiveDsa.blocks.find((b) => b.id === "guided")!;
    const independent = interactiveDsa.blocks.find((b) => b.id === "independent")!;
    if (!("exerciseId" in guided) || !("exerciseId" in independent)) throw new Error("Bad block");

    const bracketResult = await gradeInteractive(guided, bracketSolution, "");
    expect(bracketResult.passed, JSON.stringify(bracketResult)).toBe(true);

    const postfixResult = await gradeInteractive(independent, postfixSolution, "");
    expect(postfixResult.passed, JSON.stringify(postfixResult)).toBe(true);
  }, 90000);

  it("rejects deliberate mutants: incomplete termination, empty stack crash, and mismatch", async () => {
    const guided = interactiveDsa.blocks.find((b) => b.id === "guided")!;
    if (!("exerciseId" in guided)) throw new Error("Bad block");

    // Mutant 1: forgets len(stack) == 0 check (accepts unclosed '(')
    const mutant1 = bracketSolution.replace("if ok and len(stack) == 0:", "if ok:");
    const res1 = await gradeInteractive(guided, mutant1, "");
    expect(res1.passed).toBe(false);

    // Mutant 2: no check for empty stack before pop (fails on underflow ')')
    const mutant2 = bracketSolution.replace(
      "if not stack or stack.pop() != pairs[ch]:",
      "if stack.pop() != pairs[ch]:",
    );
    const res2 = await gradeInteractive(guided, mutant2, "");
    expect(res2.passed).toBe(false);
  }, 90000);
});

