import { describe, expect, it } from "vitest";
import { evaluateQuestion } from "../lib/course-assessment";

const numeric = (value: number, tolerance: number) => ({
  kind: "NUMERIC",
  options: [],
  correct: 0,
  answerKey: { value, tolerance },
  marks: 1,
});

describe("Numerical course grading", () => {
  it("includes decimal tolerance boundaries despite floating-point rounding", () => {
    expect(evaluateQuestion(numeric(0.3, 0.1), "0.4")).toBe(true);
    expect(evaluateQuestion(numeric(0.4, 0.1), "0.3")).toBe(true);
    expect(evaluateQuestion(numeric(-0.3, 0.1), "-0.4")).toBe(true);
  });

  it("rejects answers beyond the tolerance and keeps zero tolerance exact", () => {
    expect(evaluateQuestion(numeric(0.3, 0.1), "0.400000001")).toBe(false);
    expect(evaluateQuestion(numeric(0.4, 0.1), "0.299999999")).toBe(false);
    expect(evaluateQuestion(numeric(0.3, 0), "0.3")).toBe(true);
    expect(evaluateQuestion(numeric(0.3, 0), 0.1 + 0.2)).toBe(false);
    expect(evaluateQuestion(numeric(3e-12, 1e-12), 4.1e-12)).toBe(false);
  });
});
