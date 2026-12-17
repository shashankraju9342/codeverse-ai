import { describe, expect, it } from "vitest";
import {
  checkpointReducer,
  initialCheckpointState,
  getCheckpointAgentSnapshot,
  getCheckpointDataAttributes,
} from "../lib/interactive/machine";
import type { Checkpoint } from "../lib/interactive/schema";

const fixtureCheckpoint: Checkpoint = {
  blockId: "chk-1",
  mastered: false,
  attempts: 0,
  source: 'print("hello")',
  answer: "",
  feedback: "Not assessed yet.",
};

describe("Interactive Checkpoint State Machine", () => {
  it("initializes to idle state without dirty flags", () => {
    const state = initialCheckpointState(fixtureCheckpoint);
    expect(state.status).toBe("idle");
    expect(state.dirty).toBe(false);
    expect(state.source).toBe('print("hello")');
    expect(state.hint).toBe(0);
    expect(state.attempts).toBe(0);
    expect(state.mastered).toBe(false);
  });

  it("transitions to dirty when edited", () => {
    const initial = initialCheckpointState(fixtureCheckpoint);
    const updated = checkpointReducer(initial, {
      type: "EDIT_SOURCE",
      source: 'print("world")',
    });
    expect(updated.source).toBe('print("world")');
    expect(updated.dirty).toBe(true);
    expect(updated.status).toBe("idle");
  });

  it("progresses hints strictly up to maximum 3", () => {
    let state = initialCheckpointState(fixtureCheckpoint);
    state = checkpointReducer(state, { type: "NEXT_HINT" });
    expect(state.hint).toBe(1);
    state = checkpointReducer(state, { type: "NEXT_HINT" });
    expect(state.hint).toBe(2);
    state = checkpointReducer(state, { type: "NEXT_HINT" });
    expect(state.hint).toBe(3);
    state = checkpointReducer(state, { type: "NEXT_HINT" });
    expect(state.hint).toBe(3); // capped at 3
  });

  it("handles save lifecycle deterministically", () => {
    let state = initialCheckpointState(fixtureCheckpoint);
    state = checkpointReducer(state, { type: "EDIT_SOURCE", source: "new code" });
    expect(state.dirty).toBe(true);

    // Start autosave
    state = checkpointReducer(state, { type: "START_SAVE", mode: "autosave" });
    expect(state.status).toBe("saving");
    expect(state.saveMode).toBe("autosave");

    // Successful save clears dirty flag and returns to idle
    state = checkpointReducer(state, {
      type: "SAVE_SUCCEEDED",
      feedback: "Draft saved; not assessed.",
    });
    expect(state.status).toBe("idle");
    expect(state.dirty).toBe(false);
    expect(state.feedback).toBe("Draft saved; not assessed.");
  });

  it("prevents starting run or evaluation while saving is in-flight", () => {
    let state = initialCheckpointState(fixtureCheckpoint);
    state = checkpointReducer(state, { type: "START_SAVE", mode: "autosave" });
    expect(state.status).toBe("saving");

    // Attempting to run code while saving must be rejected (no state change)
    const attemptedRun = checkpointReducer(state, { type: "START_RUN" });
    expect(attemptedRun.status).toBe("saving");

    // Attempting to evaluate while saving must be rejected
    const attemptedEval = checkpointReducer(state, {
      type: "START_EVALUATION",
      requestId: "123",
    });
    expect(attemptedEval.status).toBe("saving");
  });

  it("handles evaluation success and updates attempts and mastery", () => {
    let state = initialCheckpointState(fixtureCheckpoint);
    state = checkpointReducer(state, {
      type: "START_EVALUATION",
      requestId: "req-1",
    });
    expect(state.status).toBe("evaluating");
    expect(state.requestId).toBe("req-1");

    state = checkpointReducer(state, {
      type: "EVALUATION_SUCCEEDED",
      feedback: "All test cases passed!",
      mastered: true,
      evaluation: {
        passed: true,
        feedback: "All test cases passed!",
        outcomes: [{ name: "Test 1", passed: true, status: "PASSED" }],
      },
    });

    expect(state.status).toBe("idle");
    expect(state.mastered).toBe(true);
    expect(state.attempts).toBe(1);
    expect(state.evaluation?.passed).toBe(true);
  });

  it("preserves learner code context when evaluation fails with network error", () => {
    let state = initialCheckpointState(fixtureCheckpoint);
    state = checkpointReducer(state, { type: "EDIT_SOURCE", source: "learner solution" });
    state = checkpointReducer(state, { type: "START_EVALUATION", requestId: "req-1" });

    state = checkpointReducer(state, {
      type: "EVALUATION_FAILED",
      error: "Service unavailable",
    });

    expect(state.status).toBe("error");
    expect(state.lastError).toBe("Service unavailable");
    expect(state.failedAction).toBe("submit");
    expect(state.source).toBe("learner solution"); // Work is NEVER lost!
  });

  it("produces standardized Agent Experience (AX) snapshots and DOM attributes", () => {
    let state = initialCheckpointState(fixtureCheckpoint);
    state = checkpointReducer(state, { type: "EDIT_SOURCE", source: "updated" });

    const snapshot = getCheckpointAgentSnapshot(state, "chk-1");
    expect(snapshot.machineId).toBe("checkpoint-chk-1");
    expect(snapshot.status).toBe("idle");
    expect(snapshot.phase).toBe("idle");
    expect(snapshot.isTerminal).toBe(false);
    expect(snapshot.canTransition).toContain("START_SAVE");
    expect(snapshot.canTransition).toContain("START_EVALUATION");
    expect(snapshot.context.dirty).toBe(true);

    const attrs = getCheckpointDataAttributes(state, "chk-1");
    expect(attrs["data-machine-id"]).toBe("checkpoint-chk-1");
    expect(attrs["data-machine-status"]).toBe("idle");
    expect(attrs["data-machine-dirty"]).toBe("true");
    expect(attrs["data-machine-mastered"]).toBe("false");
  });
});

