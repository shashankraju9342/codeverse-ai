export type Answer = number[] | number | null;
export type ScoringQuestion = {
  type: "MCQ" | "MSQ" | "NAT";
  marks: number;
  negativeMarks: number;
  correctOptions: number[];
  numericAnswer: number | null;
  numericTolerance: number;
};
export function scoreAnswer(q: ScoringQuestion, answer: Answer) {
  const attempted = answer !== null && (!Array.isArray(answer) || answer.length > 0);
  if (!attempted) return { correct: false, attempted: false, marks: 0 };
  let correct = false;
  if (q.type === "NAT")
    correct =
      typeof answer === "number" &&
      Number.isFinite(answer) &&
      q.numericAnswer !== null &&
      Math.abs(answer - q.numericAnswer) <= q.numericTolerance + 1e-9;
  else if (Array.isArray(answer)) {
    const selected = [...new Set(answer)].sort((a, b) => a - b);
    const key = [...q.correctOptions].sort((a, b) => a - b);
    correct =
      (q.type !== "MCQ" || selected.length === 1) &&
      selected.length === key.length &&
      selected.every((v, i) => v === key[i]);
  }
  return { correct, attempted, marks: correct ? q.marks : q.type === "MCQ" ? -q.negativeMarks : 0 };
}
export const MASTERY_WEIGHTS = { accuracy: 0.7, evidence: 0.2, speed: 0.1 };
export function calculateMastery(
  correct: number,
  attempted: number,
  averageSeconds: number,
  daysSince = 0,
) {
  if (!attempted) return 0;
  const { accuracy, evidence, speed } = MASTERY_WEIGHTS;
  return Math.round(
    Math.max(
      0,
      Math.min(
        100,
        ((correct / attempted) * accuracy +
          Math.min(attempted / 20, 1) * evidence * (correct / attempted) +
          Math.min(120 / Math.max(averageSeconds, 1), 1) * (correct / attempted) * speed) *
          100 -
          Math.min(daysSince * 0.4, 20),
      ),
    ),
  );
}
export function revisionDays(correct: boolean, count: number) {
  return correct ? [1, 3, 7, 14, 30][Math.min(Math.max(count - 1, 0), 4)] : 1;
}
export function hasAnswer(answer: Answer | undefined) {
  return answer !== undefined && answer !== null && (!Array.isArray(answer) || answer.length > 0);
}
export type ResultRow = {
  id: string;
  subject: string;
  topic: string;
  type: string;
  difficulty: string;
  timeSeconds: number;
  correct: boolean;
  attempted: boolean;
  marks: number;
};
export function summarizeResults(rows: ResultRow[]) {
  const attempted = rows.filter((r) => r.attempted);
  const earned = rows.reduce((sum, r) => sum + Math.max(r.marks, 0), 0);
  const deductions = rows.reduce((sum, r) => sum + Math.max(-r.marks, 0), 0);
  return {
    correct: rows.filter((r) => r.correct).length,
    incorrect: attempted.filter((r) => !r.correct).length,
    unanswered: rows.length - attempted.length,
    earned,
    deductions,
    net: earned - deductions,
    averageSeconds: attempted.length
      ? Math.round(attempted.reduce((sum, r) => sum + r.timeSeconds, 0) / attempted.length)
      : 0,
  };
}
export function estimatePracticeScore(scores: { score: number; maxScore: number }[]) {
  if (scores.length < 3) return null;
  const valid = scores.slice(0, 5).filter((s) => s.maxScore > 0);
  if (valid.length < 3) return null;
  return Math.max(
    0,
    Math.round(valid.reduce((sum, s) => sum + (s.score / s.maxScore) * 100, 0) / valid.length),
  );
}
export function adaptivePriority(
  mastery: number | undefined,
  due: boolean,
  recent: boolean,
  wrong: boolean,
) {
  return (
    (mastery === undefined ? 55 : 100 - mastery) +
    (due ? 25 : 0) +
    (wrong ? 20 : 0) -
    (recent ? 80 : 0)
  );
}
