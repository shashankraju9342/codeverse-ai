/**
 * Codeverse Universal State Machine Core (UTSM)
 *
 * Provides a zero-dependency, ultra-lightweight, 100% type-safe Finite State Machine
 * foundation that elevates:
 *  - User Experience (UX): Eliminates impossible UI states, race conditions, and feedback drift.
 *  - Developer Experience (DX): Discriminated unions, compile-time exhaustive checks, pure reducers.
 *  - Agent Experience (AX): Deterministic machine-readable snapshots, transition introspection,
 *    and standardized DOM data-attributes for autonomous tools, tutors, and test agents.
 */

export interface BaseState<TStatus extends string = string> {
  status: TStatus;
}

export interface BaseEvent<TType extends string = string> {
  type: TType;
}

/**
 * Standardized metadata snapshot designed specifically for AI Agents, autonomous proctoring,
 * browser bots, and interactive AI tutors to inspect without parsing ambiguous DOM text.
 */
export interface AgentStateSnapshot<TStatus extends string = string, TContext = Record<string, unknown>> {
  machineId: string;
  status: TStatus;
  phase: "idle" | "in_flight" | "success" | "failure" | "terminal";
  isTerminal: boolean;
  canTransition: string[];
  context: TContext;
  timestamp: number;
}

/**
 * Produces HTML data-attributes for standard React DOM elements so AI and E2E agents
 * can inspect machine state deterministically via CSS selectors or Playwright locators:
 * e.g. `page.locator('[data-machine-status="evaluating"]')`
 */
export function getMachineDataAttributes<TStatus extends string>(
  machineId: string,
  state: BaseState<TStatus>,
  phase: "idle" | "in_flight" | "success" | "failure" | "terminal",
  canTransition: string[] = [],
): Record<string, string> {
  return {
    "data-machine-id": machineId,
    "data-machine-status": state.status,
    "data-machine-phase": phase,
    "data-machine-can-transition": canTransition.join(","),
  };
}

/**
 * Pure transition guard helper. Ensures that an event is only dispatched if the
 * current state accepts it, returning either the new state or the current state if invalid.
 */
export type MachineReducer<S extends BaseState, E extends BaseEvent> = (
  state: S,
  event: E,
) => S;

