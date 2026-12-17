// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TracePlayer, InteractivePlayer } from "../features/learning/interactive-player";
import { interactivePython } from "../prisma/curriculum/python/control-flow/interactive";
import { publicLesson } from "../lib/interactive/schema";
vi.mock("../features/ide/code-editor", () => ({
  CodeEditor: () => <textarea aria-label="Source code" />,
}));
afterEach(cleanup);
it("provides keyboard-native trace controls, line/state announcements and reset", () => {
  const block = publicLesson(interactivePython).blocks.find((b) => b.type === "CODE_TRACE")!;
  if (block.type !== "CODE_TRACE") throw new Error("Missing trace");
  render(<TracePlayer block={block} />);
  const next = screen.getByRole("button", { name: "Next step" });
  next.focus();
  expect(document.activeElement).toBe(next);
  fireEvent.click(next);
  expect(screen.getByText(/Current line 2/)).toBeTruthy();
  expect(screen.getByText("remaining", { selector: "dt" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Reset trace" }));
  expect(screen.getByText(/Current line 1/)).toBeTruthy();
  expect(
    (screen.getByRole("button", { name: "Previous step" }) as HTMLButtonElement).disabled,
  ).toBe(true);
});
it("renders all five checkpoints, progressive hints, no automatic solution and honest preview messaging", () => {
  const lesson = publicLesson(interactivePython);
  render(
    <InteractivePlayer
      lessonId="fixture"
      initial={{
        lesson,
        preview: true,
        checkpoints: lesson.blocks
          .filter((b) => "exerciseId" in b)
          .map((b) => ({
            blockId: b.id,
            mastered: false,
            attempts: 0,
            source: "",
            answer: "",
            feedback: "Not assessed yet.",
          })),
      }}
    />,
  );
  expect(screen.getAllByRole("button", { name: "Check checkpoint" })).toHaveLength(5);
  expect(screen.getByText("Unpublished preview.")).toBeTruthy();
  expect(screen.queryByText(/Only the accepted branch/)).toBeNull();
  fireEvent.click(screen.getAllByRole("button", { name: "Next hint (0/3)" })[1]);
  expect(screen.getByText(/Which values describe a valid request/)).toBeTruthy();
  expect(screen.queryByText(/Only the accepted branch/)).toBeNull();
  expect(screen.getByLabelText(/Use AI to select a hint/)).toBeTruthy();
});
