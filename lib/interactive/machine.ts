import type { Checkpoint, Evaluation } from "./schema";
import type { ExecutionResult } from "@/lib/ide/languages";
import {
  type AgentStateSnapshot,
  type BaseState,
  getMachineDataAttributes,
} from "@/lib/machine/core";

export type CheckpointStatus = "idle" | "saving" | "running" | "evaluating" | "error";

export interface CheckpointContext {
  source: string;
  answer: string;
  feedback: string;
  dirty: boolean;
  hint: number;
  output?: ExecutionResult;
  evaluation?: Evaluation;
  mastered: boolean;
  attempts: number;
  lastError?: string;
  failedAction?: "save" | "run" | "submit";
  saveMode?: "autosave" | "manual_save";
  requestId?: string;
}

export type CheckpointState = BaseState<CheckpointStatus> & CheckpointContext;

export type CheckpointEvent =
  | { type: "EDIT_SOURCE"; source: string }
  | { type: "EDIT_ANSWER"; answer: string }
  | { type: "NEXT_HINT" }
  | { type: "START_SAVE"; mode: "autosave" | "manual_save" }
  | { type: "SAVE_SUCCEEDED"; feedback: string }
  | { type: "SAVE_FAILED"; error: string }
  | { type: "START_RUN" }
  | { type: "RUN_SUCCEEDED"; output?: ExecutionResult; feedback: string }
  | { type: "RUN_FAILED"; error: string }
  | { type: "START_EVALUATION"; requestId: string }
  | {
      type: "EVALUATION_SUCCEEDED";
      evaluation?: Evaluation;
      feedback: string;
      output?: ExecutionResult;
      mastered?: boolean;
    }
  | { type: "EVALUATION_FAILED"; error: string }
  | { type: "CLEAR_ERROR" }
  | { type: "SYNC_FROM_PROPS"; checkpoint: Checkpoint };

export function initialCheckpointState(checkpoint: Checkpoint): CheckpointState {
  return {
    status: "idle",
    source: checkpoint.source,
    answer: checkpoint.answer,
    feedback: checkpoint.feedback,
    dirty: false,
    hint: 0,
    evaluation: checkpoint.evaluation,
    mastered: checkpoint.mastered,
    attempts: checkpoint.attempts,
  };
}

/**
 * Pure, deterministic reducer managing the learner checkpoint lifecycle.
 * Eliminates impossible states and race conditions between autosaving, manual saving,
 * running public examples, and submitting formal assessments.
 */
export function checkpointReducer(
  state: CheckpointState,
  event: CheckpointEvent,
): CheckpointState {
  switch (event.type) {
    case "EDIT_SOURCE":
      return {
        ...state,
        source: event.source,
        dirty: true,
      };

    case "EDIT_ANSWER":
      return {
        ...state,
        answer: event.answer,
        dirty: true,
      };

    case "NEXT_HINT":
      return {
        ...state,
        hint: Math.min(3, state.hint + 1),
      };

    case "START_SAVE":
      if (state.status === "running" || state.status === "evaluating") {
        // Disallow save while another heavy operation is actively in flight
        return state;
      }
      return {
        ...state,
        status: "saving",
        saveMode: event.mode,
      };

    case "SAVE_SUCCEEDED":
      return {
        ...state,
        status: "idle",
        feedback: event.feedback,
        dirty: false,
        saveMode: undefined,
        lastError: undefined,
      };

    case "SAVE_FAILED":
      return {
        ...state,
        status: "error",
        lastError: event.error,
        failedAction: "save",
        feedback: event.error,
        saveMode: undefined,
      };

    case "START_RUN":
      if (state.status === "saving" || state.status === "evaluating") {
        return state;
      }
      return {
        ...state,
        status: "running",
        lastError: undefined,
      };

    case "RUN_SUCCEEDED":
      return {
        ...state,
        status: "idle",
        output: event.output,
        feedback: event.feedback,
        dirty: false,
        lastError: undefined,
      };

    case "RUN_FAILED":
      return {
        ...state,
        status: "error",
        lastError: event.error,
        failedAction: "run",
        feedback: event.error,
      };

    case "START_EVALUATION":
      if (state.status === "saving" || state.status === "running") {
        return state;
      }
      return {
        ...state,
        status: "evaluating",
        requestId: event.requestId,
        lastError: undefined,
      };

    case "EVALUATION_SUCCEEDED":
      return {
        ...state,
        status: "idle",
        feedback: event.feedback,
        evaluation: event.evaluation ?? state.evaluation,
        output: event.output ?? state.output,
        mastered: event.mastered ?? state.mastered,
        attempts: state.attempts + 1,
        dirty: false,
        requestId: undefined,
        lastError: undefined,
      };

    case "EVALUATION_FAILED":
      return {
        ...state,
        status: "error",
        lastError: event.error,
        failedAction: "submit",
        feedback: event.error,
        requestId: undefined,
      };

    case "CLEAR_ERROR":
      return {
        ...state,
        status: "idle",
        lastError: undefined,
        failedAction: undefined,
      };

    case "SYNC_FROM_PROPS":
      return {
        ...state,
        mastered: event.checkpoint.mastered,
        attempts: event.checkpoint.attempts,
        evaluation: event.checkpoint.evaluation ?? state.evaluation,
        feedback: event.checkpoint.feedback || state.feedback,
      };

    default:
      return state;
  }
}

/**
 * Derives valid transitions from current state to support both UI button disabling
 * and Agent Experience (AX) introspection.
 */
export function getAvailableTransitions(state: CheckpointState): string[] {
  const transitions: string[] = ["EDIT_SOURCE", "EDIT_ANSWER"];
  if (state.hint < 3) transitions.push("NEXT_HINT");

  if (state.status === "idle" || state.status === "error") {
    if (state.dirty) transitions.push("START_SAVE");
    transitions.push("START_RUN");
    transitions.push("START_EVALUATION");
  }

  if (state.status === "error") {
    transitions.push("CLEAR_ERROR");
  }

  return transitions;
}

/**
 * Creates an inspectable agent snapshot for automated AI tutors, test runners,
 * or evaluation tools.
 */
export function getCheckpointAgentSnapshot(
  state: CheckpointState,
  blockId: string,
): AgentStateSnapshot<CheckpointStatus, CheckpointContext> {
  const phase =
    state.status === "saving" || state.status === "running" || state.status === "evaluating"
      ? "in_flight"
      : state.status === "error"
        ? "failure"
        : state.mastered
          ? "success"
          : "idle";

  return {
    machineId: `checkpoint-${blockId}`,
    status: state.status,
    phase,
    isTerminal: state.mastered,
    canTransition: getAvailableTransitions(state),
    context: {
      source: state.source,
      answer: state.answer,
      feedback: state.feedback,
      dirty: state.dirty,
      hint: state.hint,
      output: state.output,
      evaluation: state.evaluation,
      mastered: state.mastered,
      attempts: state.attempts,
      lastError: state.lastError,
      failedAction: state.failedAction,
    },
    timestamp: Date.now(),
  };
}

export function getCheckpointDataAttributes(
  state: CheckpointState,
  blockId: string,
): Record<string, string> {
  const phase =
    state.status === "saving" || state.status === "running" || state.status === "evaluating"
      ? "in_flight"
      : state.status === "error"
        ? "failure"
        : state.mastered
          ? "success"
          : "idle";

  return {
    ...getMachineDataAttributes(
      `checkpoint-${blockId}`,
      state,
      phase,
      getAvailableTransitions(state),
    ),
    "data-machine-dirty": String(state.dirty),
    "data-machine-mastered": String(state.mastered),
  };
}

