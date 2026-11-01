export type CourseAnswer = number | string | number[];
export type LearningQuestion = {
  kind: string;
  options: string[];
  correct: number;
  answerKey: unknown;
  marks: number;
};
export const normalizeResponse = (s: string) =>
  s
    .trim()
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ");
// Token comparison for short fill/repair responses; this never executes code.
export function normalizeExerciseResponse(kind: string, value: string) {
  if (!["FIX_BUG", "FILL_CODE"].includes(kind)) return normalizeResponse(value);
  return JSON.stringify(
    value.match(
      /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[A-Za-z_]\w*|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?[Ll]?|===|!==|==|!=|<=|>=|&&|\|\||\/\/|\*\*|\S/g,
    ) ?? [],
  );
}
export function evaluateQuestion(q: LearningQuestion, answer: CourseAnswer) {
  if (q.kind === "MSQ") {
    if (
      !Array.isArray(answer) ||
      !answer.length ||
      answer.some((n) => !Number.isInteger(n) || n < 0 || n >= q.options.length)
    )
      throw new Error("Choose valid options for every question.");
    const expected = q.answerKey as number[];
    return (
      new Set(answer).size === answer.length &&
      answer.length === expected.length &&
      expected.every((n) => answer.includes(n))
    );
  }
  if (q.kind === "NUMERIC") {
    if (
      (typeof answer !== "string" && typeof answer !== "number") ||
      String(answer).trim() === "" ||
      !Number.isFinite(Number(answer))
    )
      throw new Error("Enter a finite numerical answer.");
    const key = q.answerKey as { value: number; tolerance: number };
    const value = Number(answer);
    const difference = Math.abs(value - key.value);
    // Decimal boundary subtraction can round just above the allowed tolerance.
    // Scale the rounding allowance to the operands and preserve exact grading
    // when the author explicitly specifies zero tolerance.
    const rounding =
      key.tolerance > 0
        ? Number.EPSILON * Math.max(Math.abs(value), Math.abs(key.value), key.tolerance) * 4
        : 0;
    return difference <= key.tolerance || difference - key.tolerance <= rounding;
  }
  if (!q.options.length) {
    if (typeof answer !== "string" || !answer.trim())
      throw new Error("Answer every short-response question.");
    return (q.answerKey as string[]).some(
      (s) => normalizeResponse(s).toLowerCase() === normalizeResponse(answer).toLowerCase(),
    );
  }
  if (
    typeof answer !== "number" ||
    !Number.isInteger(answer) ||
    answer < 0 ||
    answer >= q.options.length
  )
    throw new Error("Choose a valid option for every question.");
  return answer === q.correct;
}
