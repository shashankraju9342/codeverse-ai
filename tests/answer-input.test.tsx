// @vitest-environment jsdom
import { afterEach, describe, it, expect } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { useState } from "react";
import { AnswerInput, type PublicQuestion } from "../features/gate/practice-player";
import type { Answer } from "../lib/gate";
afterEach(cleanup);
const question: PublicQuestion = {
  id: "q1",
  text: "Choose an answer",
  type: "MCQ",
  options: ["Alpha", "Beta", "Gamma"],
  marks: 1,
  negativeMarks: 1 / 3,
  topic: "Test",
  subject: "Test",
  sourceLabel: "PRACTICE",
  difficulty: "Easy",
};
function Harness({ type }: { type: PublicQuestion["type"] }) {
  const [answer, setAnswer] = useState<Answer>(null);
  return (
    <>
      <AnswerInput q={{ ...question, type }} answer={answer} onChange={setAnswer} />
      <output data-testid="answer">{JSON.stringify(answer)}</output>
    </>
  );
}
describe("Accessible answer entry", () => {
  it("replaces the prior single-choice answer", () => {
    render(<Harness type="MCQ" />);
    fireEvent.click(screen.getByRole("radio", { name: "A.Alpha" }));
    fireEvent.click(screen.getByRole("radio", { name: "B.Beta" }));
    expect(screen.getByTestId("answer").textContent).toBe("[1]");
  });
  it("toggles an MSQ option without discarding other selections", () => {
    render(<Harness type="MSQ" />);
    fireEvent.click(screen.getByRole("checkbox", { name: "A.Alpha" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "C.Gamma" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "A.Alpha" }));
    expect(screen.getByTestId("answer").textContent).toBe("[2]");
  });
  it("distinguishes a numerical zero from no answer", () => {
    render(<Harness type="NAT" />);
    const input = screen.getByLabelText("Numerical answer");
    fireEvent.change(input, { target: { value: "0" } });
    expect(screen.getByTestId("answer").textContent).toBe("0");
    fireEvent.change(input, { target: { value: "" } });
    expect(screen.getByTestId("answer").textContent).toBe("null");
  });
});
