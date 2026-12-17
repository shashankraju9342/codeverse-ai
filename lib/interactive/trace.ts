import type { TraceFrame } from "./schema";

export const bookingTraceCode = `remaining = 4
requests = [2, 3, 2]
for index, seats in enumerate(requests):
    if 0 < seats <= remaining:
        remaining -= seats
        print("accepted", seats)
    else:
        print("rejected", seats)
print("remaining", remaining)`;

/** Authored example interpreter, not an arbitrary Python debugger. Frames are pre-line state. */
export function bookingTrace(): TraceFrame[] {
  const frames: TraceFrame[] = [];
  let remaining = 4;
  const requests = [2, 3, 2];
  const output: string[] = [];
  let variables: TraceFrame["variables"] = {};
  const frame = (line: number, iteration: number, explanation: string) =>
    frames.push({ line, iteration, variables: { ...variables }, output: [...output], explanation });
  frame(1, -1, "Initialize capacity before processing requests.");
  variables = { remaining };
  frame(2, -1, "Read requests in arrival order.");
  variables = { remaining, requests };
  requests.forEach((seats, index) => {
    frame(3, index, "The loop fetches the next request; the iteration index is zero-based.");
    variables = { remaining, requests, index, seats };
    frame(4, index, "Check positivity and available capacity before changing state.");
    if (seats > 0 && seats <= remaining) {
      frame(5, index, "Accept this request and subtract only its seats.");
      remaining -= seats;
      variables = { ...variables, remaining };
      frame(6, index, "Print the accepted request.");
      output.push(`accepted ${seats}`);
    } else {
      frame(8, index, "Reject this request; capacity stays unchanged.");
      output.push(`rejected ${seats}`);
    }
  });
  frame(9, 3, "The iterable is exhausted. Print the final remaining capacity.");
  output.push(`remaining ${remaining}`);
  frame(9, 3, "Execution finished. The exact-fit request was accepted.");
  return frames;
}
