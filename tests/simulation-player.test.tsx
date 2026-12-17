// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { SimulationPlayer } from "../features/learning/simulation-player";
import { interactiveDsa } from "../prisma/curriculum/dsa/interactive";
import { publicLesson } from "../lib/interactive/schema";

afterEach(cleanup);

it("provides keyboard-native simulation controls, slot rendering, and reset", () => {
  const block = publicLesson(interactiveDsa).blocks.find((b) => b.type === "VISUAL_SIMULATION")!;
  if (block.type !== "VISUAL_SIMULATION") throw new Error("Missing visual simulation block");

  render(<SimulationPlayer block={block} />);

  // Should start with empty stack notice
  expect(screen.getByText(/\(stack is empty/)).toBeTruthy();

  const next = screen.getByRole("button", { name: "Next step" });
  next.focus();
  expect(document.activeElement).toBe(next);

  // Advance to step 2 (first push)
  fireEvent.click(next);
  expect(screen.getByText(/Step 2/)).toBeTruthy();
  expect(screen.getByText("TOP ←")).toBeTruthy();
  expect(screen.queryByText(/\(stack is empty/)).toBeNull();

  // Reset to initial
  fireEvent.click(screen.getByRole("button", { name: "Reset simulation" }));
  expect(screen.getByText(/Step 1/)).toBeTruthy();
  expect(screen.getByText(/\(stack is empty/)).toBeTruthy();
  expect((screen.getByRole("button", { name: "Previous step" }) as HTMLButtonElement).disabled).toBe(
    true,
  );
});

