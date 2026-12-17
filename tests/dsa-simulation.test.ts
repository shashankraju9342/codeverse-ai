import { describe, expect, it } from "vitest";
import {
  visualSimulationBlockSchema,
  publicLesson,
  interactiveSchema,
} from "../lib/interactive/schema";
import { stackBracketSimulation } from "../lib/interactive/dsa-simulation";
import { interactiveDsa } from "../prisma/curriculum/dsa/interactive";

describe("DSA Visual Simulation & Interactive Lesson", () => {
  it("validates first-class VISUAL_SIMULATION schema and rejects invalid steps", () => {
    const valid = {
      id: "stack-test",
      title: "Stack Simulator",
      type: "VISUAL_SIMULATION" as const,
      kind: "STACK" as const,
      capacity: 5,
      initialElements: [],
      steps: [
        {
          operation: "push('(')",
          explanation: "Opening bracket pushed.",
          elements: ["("],
          pointers: { top: 0 },
        },
      ],
    };
    expect(visualSimulationBlockSchema.parse(valid)).toEqual(valid);

    // Rejects empty steps array
    expect(() =>
      visualSimulationBlockSchema.parse({ ...valid, steps: [] }),
    ).toThrow();

    // Rejects invalid kind
    expect(() =>
      visualSimulationBlockSchema.parse({ ...valid, kind: "TREE" }),
    ).toThrow();
  });

  it("preserves visual simulation in public DTO without leaking private assessment fields", () => {
    const pub = publicLesson(interactiveDsa);
    const simBlock = pub.blocks.find((b) => b.type === "VISUAL_SIMULATION");
    expect(simBlock).toBeDefined();
    if (simBlock?.type === "VISUAL_SIMULATION") {
      expect(simBlock.kind).toBe("STACK");
      expect(simBlock.steps.length).toBeGreaterThan(0);
    }

    // Assessed checkpoints should not leak hidden tests
    const guided = pub.blocks.find((b) => b.id === "guided");
    expect(guided).toBeDefined();
    if (guided && "examples" in guided) {
      expect(guided.examples.every((e: { name: string }) => !e.name.includes("Hidden"))).toBe(true);
      expect((guided as Record<string, unknown>).tests).toBeUndefined();
    }
  });

  it("ensures stackBracketSimulation correctly tracks LIFO invariant to empty termination", () => {
    const frames = stackBracketSimulation();
    expect(frames.length).toBeGreaterThanOrEqual(7);

    // Initial frame must be empty
    expect(frames[0].elements).toEqual([]);
    expect(frames[0].pointers.top).toBe(-1);

    // Frame 1 should have 1 element
    expect(frames[1].elements).toEqual(["("]);
    expect(frames[1].pointers.top).toBe(0);

    // Final frame should be empty and valid
    const last = frames[frames.length - 1];
    expect(last.elements).toEqual([]);
    expect(last.pointers.top).toBe(-1);
    expect(last.operation).toContain("Valid");
  });

  it("passes full interactiveSchema validation for interactiveDsa", () => {
    expect(() => interactiveSchema.parse(interactiveDsa)).not.toThrow();
    expect(interactiveDsa.blocks.filter((b) => "exerciseId" in b).length).toBe(5);
  });
});

