import type { SimulationStep } from "./schema";

/**
 * Authored simulation frames for balanced bracket parsing: "(()())".
 * Represents discrete LIFO stack state transitions.
 */
export function stackBracketSimulation(): SimulationStep[] {
  return [
    {
      operation: "Initial state",
      explanation: "Stack is initialized empty. Invariant: the stack stores unmatched opening brackets in arrival order.",
      elements: [],
      pointers: { top: -1 },
    },
    {
      operation: "Read '(': push('(')",
      explanation: "An opening bracket arrives at index 0. Push it onto the stack. Top pointer advances to slot 0.",
      elements: ["("],
      pointers: { top: 0 },
      highlight: 0,
    },
    {
      operation: "Read '(': push('(')",
      explanation: "A second opening bracket arrives at index 1. Push it on top of the first. Top pointer advances to slot 1.",
      elements: ["(", "("],
      pointers: { top: 1 },
      highlight: 1,
    },
    {
      operation: "Read ')': pop() -> '('",
      explanation: "A closing bracket ')' arrives at index 2. It matches the top opening bracket '('. Pop it. Top pointer drops to slot 0.",
      elements: ["("],
      pointers: { top: 0 },
      highlight: 0,
    },
    {
      operation: "Read '(': push('(')",
      explanation: "An opening bracket arrives at index 3. Push it onto the stack. Top pointer advances to slot 1.",
      elements: ["(", "("],
      pointers: { top: 1 },
      highlight: 1,
    },
    {
      operation: "Read ')': pop() -> '('",
      explanation: "A closing bracket ')' arrives at index 4. It matches the top opening bracket '('. Pop it. Top pointer drops to slot 0.",
      elements: ["("],
      pointers: { top: 0 },
      highlight: 0,
    },
    {
      operation: "Read ')': pop() -> '('",
      explanation: "The final closing bracket arrives at index 5. It matches the remaining opening bracket. Pop it. The stack is now empty.",
      elements: [],
      pointers: { top: -1 },
    },
    {
      operation: "Scan complete: Valid",
      explanation: "Input string is exhausted and the stack is empty. All opening brackets were matched in proper nested order. The invariant holds.",
      elements: [],
      pointers: { top: -1 },
    },
  ];
}

