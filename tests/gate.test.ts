import { describe, it, expect } from "vitest";
import {
  scoreAnswer,
  calculateMastery,
  revisionDays,
  estimatePracticeScore,
  adaptivePriority,
  type ScoringQuestion,
} from "../lib/gate";
import { questionSchema } from "../server/validation";
const mcq: ScoringQuestion = {
  type: "MCQ",
  marks: 2,
  negativeMarks: 2 / 3,
  correctOptions: [1],
  numericAnswer: null,
  numericTolerance: 0,
};
describe("GATE scoring", () => {
  it("scores correct, incorrect and omitted MCQ answers", () => {
    expect(scoreAnswer(mcq, [1]).marks).toBe(2);
    expect(scoreAnswer(mcq, [0]).marks).toBeCloseTo(-2 / 3);
    expect(scoreAnswer(mcq, [])).toEqual({ correct: false, attempted: false, marks: 0 });
    expect(scoreAnswer(mcq, null).marks).toBe(0);
    expect(scoreAnswer(mcq, [1, 2]).correct).toBe(false);
  });
  it("MSQ requires an exact set with no negative or partial credit", () => {
    const q = { ...mcq, type: "MSQ" as const, correctOptions: [0, 2] };
    expect(scoreAnswer(q, [2, 0]).marks).toBe(2);
    expect(scoreAnswer(q, [0]).marks).toBe(0);
    expect(scoreAnswer(q, [0, 1, 2]).marks).toBe(0);
  });
  it("NAT handles zero, tolerance boundaries and nonfinite values", () => {
    const q = { ...mcq, type: "NAT" as const, numericAnswer: 0, numericTolerance: 0.01 };
    expect(scoreAnswer(q, 0).correct).toBe(true);
    expect(scoreAnswer(q, 0.01).correct).toBe(true);
    expect(scoreAnswer(q, 0.02).marks).toBe(0);
    expect(scoreAnswer(q, NaN).correct).toBe(false);
    expect(scoreAnswer(q, null).attempted).toBe(false);
  });
  it("uses per-question configured penalties", () =>
    expect(scoreAnswer({ ...mcq, negativeMarks: 0.5 }, [0]).marks).toBe(-0.5));
  it("mastery requires evidence and decays within bounds", () => {
    expect(calculateMastery(0, 0, 0)).toBe(0);
    expect(calculateMastery(1, 1, 20)).toBeLessThan(calculateMastery(20, 20, 20));
    expect(calculateMastery(20, 20, 20, 30)).toBeLessThan(calculateMastery(20, 20, 20, 0));
    expect(calculateMastery(0, 20, 300)).toBeGreaterThanOrEqual(0);
  });
  it("prioritizes weak and due topics while avoiding recent successes", () => {
    expect(adaptivePriority(20, true, false, true)).toBeGreaterThan(
      adaptivePriority(90, false, true, false),
    );
    expect(revisionDays(false, 4)).toBe(1);
    expect(revisionDays(true, 20)).toBe(30);
  });
  it("does not estimate a score with insufficient tests", () => {
    expect(estimatePracticeScore([{ score: 1, maxScore: 2 }])).toBeNull();
    expect(estimatePracticeScore(Array(3).fill({ score: 1, maxScore: 2 }))).toBe(50);
  });
  it("rejects invalid answer keys and untraceable official sources", () => {
    const base = {
      topicId: "paging",
      type: "MCQ",
      text: "A sufficiently long question?",
      options: ["A", "B"],
      correctOptions: [5],
      explanation: "A clear explanation",
      marks: 1,
      sourceName: "Author",
    };
    expect(questionSchema.safeParse(base).success).toBe(false);
    expect(
      questionSchema.safeParse({ ...base, correctOptions: [0], sourceLabel: "OFFICIAL" }).success,
    ).toBe(false);
    expect(questionSchema.safeParse({ ...base, correctOptions: [0] }).success).toBe(true);
  });
});
