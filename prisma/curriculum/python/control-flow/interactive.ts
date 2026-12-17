import { interactiveSchema } from "../../../../lib/interactive/schema";
import { bookingTrace, bookingTraceCode } from "../../../../lib/interactive/trace";

const bookingPrompt =
  "Read capacity from the first input line, then space-separated integer booking requests from the second (which may be empty). In arrival order, accept only positive requests that fit remaining capacity. Print accepted N or rejected N for each request, then remaining N. A rejected request must not change capacity. Capacity is a nonnegative integer.";
const bookingTests = [
  {
    name: "Arrival order",
    stdin: "4\n2 3 2\n",
    expected: "accepted 2\nrejected 3\naccepted 2\nremaining 0\n",
    hidden: false,
  },
  {
    name: "Invalid requests",
    stdin: "3\n0 -1 2\n",
    expected: "rejected 0\nrejected -1\naccepted 2\nremaining 1\n",
    hidden: false,
  },
  { name: "Empty", stdin: "5\n\n", expected: "remaining 5\n", hidden: true },
  {
    name: "Exact boundary",
    stdin: "7\n8 7 1\n",
    expected: "rejected 8\naccepted 7\nrejected 1\nremaining 0\n",
    hidden: true,
  },
  {
    name: "Zero capacity",
    stdin: "0\n0 -2 1\n",
    expected: "rejected 0\nrejected -2\nrejected 1\nremaining 0\n",
    hidden: true,
  },
];
const hints: [string, string, string] = [
  "Which values describe a valid request, and which describe the current state? Try one request at a time.",
  "Check both positivity and available seats. Does equality belong to the accepted or rejected branch?",
  "Only the accepted branch should subtract seats. Trace capacity before and after a rejected request, then an exact-fit request.",
];
export const interactivePython = interactiveSchema.parse({
  schemaVersion: 1,
  version: 1,
  status: "DRAFT",
  title: "Booking desk: think, trace, build",
  blocks: [
    {
      id: "concept",
      type: "CONCEPT",
      title: "One request, one decision",
      text: "A loop processes requests in order. A condition decides which branch runs; state carries the result into the next iteration. At a booking desk, accept a positive request only when it fits. Rejections leave the remaining seats unchanged. Your goal is to explain a trace, build the rule, repair a boundary bug, and transfer the idea to a new task.",
      narration: "NOT_RECORDED",
    },
    {
      id: "trace",
      type: "CODE_TRACE",
      title: "Watch capacity change",
      language: "python",
      code: bookingTraceCode,
      frames: bookingTrace(),
    },
    {
      id: "predict",
      type: "OUTPUT_PREDICTION",
      title: "Predict before running",
      exerciseId: "interactive-python-predict",
      required: true,
      prompt: "What does this program print? Enter exactly three lines.",
      code: "remaining = 3\nfor seats in [4, 1, 2]:\n    if 0 < seats <= remaining:\n        remaining -= seats\n    print(remaining)",
      acceptedAnswers: ["3\n2\n0"],
      hints: [
        "Track remaining after each request, including rejected requests.",
        "The first request is larger than capacity. Is capacity changed?",
        "The print is inside the loop but outside the if, so there is one output line for every request.",
      ],
    },
    {
      id: "guided",
      type: "CODE_CHALLENGE",
      title: "Build the booking desk",
      exerciseId: "interactive-python-guided",
      required: true,
      language: "python",
      prompt: bookingPrompt,
      starterCode:
        'remaining = int(input())\nrequests = [int(value) for value in input().split()]\nfor seats in requests:\n    # Replace this placeholder with an acceptance check.\n    print("rejected", seats)\nprint("remaining", remaining)\n',
      tests: bookingTests,
      hints,
    },
    {
      id: "debug",
      type: "DEBUG_CHALLENGE",
      title: "Repair an exact-fit rejection",
      exerciseId: "interactive-python-debug",
      required: true,
      language: "python",
      prompt:
        bookingPrompt +
        " The code works for some requests but incorrectly rejects a valid boundary case. Find and repair the condition.",
      starterCode:
        'remaining = int(input())\nrequests = [int(value) for value in input().split()]\nfor seats in requests:\n    if 0 < seats < remaining:\n        remaining -= seats\n        print("accepted", seats)\n    else:\n        print("rejected", seats)\nprint("remaining", remaining)\n',
      tests: bookingTests,
      hints,
    },
    {
      id: "independent",
      type: "CODE_CHALLENGE",
      title: "Transfer: fill a delivery van",
      exerciseId: "interactive-python-independent",
      required: true,
      language: "python",
      prompt:
        "Start fresh. Read a nonnegative integer weight limit, then space-separated integer package weights (possibly empty). Load each positive package that fits, in order; skip the others without changing remaining capacity. Print only loaded COUNT and remaining WEIGHT on two lines. Count packages, not their total weight.",
      starterCode: "# Read inputs, process packages, and print the two-line summary.\n",
      hints: [
        "Which two pieces of state must survive from one package to the next?",
        "Track remaining weight and the number of accepted packages separately.",
        "Increase the count only when a positive package fits; do not stop when a package is too large.",
      ],
      tests: [
        {
          name: "Skip and continue",
          stdin: "6\n4 3 2\n",
          expected: "loaded 2\nremaining 0\n",
          hidden: false,
        },
        { name: "Empty van", stdin: "8\n\n", expected: "loaded 0\nremaining 8\n", hidden: false },
        {
          name: "Nonpositive packages",
          stdin: "5\n0 -1 2 3 1\n",
          expected: "loaded 2\nremaining 0\n",
          hidden: true,
        },
        {
          name: "Zero limit",
          stdin: "0\n1 0 -1\n",
          expected: "loaded 0\nremaining 0\n",
          hidden: true,
        },
        {
          name: "Count not sum",
          stdin: "9\n3 20 3 2\n",
          expected: "loaded 3\nremaining 1\n",
          hidden: true,
        },
      ],
    },
    {
      id: "concept-check",
      type: "KNOWLEDGE_CHECK",
      title: "Explain the invariant",
      exerciseId: "interactive-python-concept",
      required: true,
      prompt: "After any number of requests, which statement must remain true?",
      options: [
        "Remaining capacity equals initial capacity minus accepted seats.",
        "Every request reduces remaining capacity.",
        "A rejected request ends the loop.",
        "Remaining capacity must always be positive.",
      ],
      acceptedAnswers: ["Remaining capacity equals initial capacity minus accepted seats."],
      hints: [
        "An invariant is a fact that stays true after every iteration.",
        "Compare the effect of accepted and rejected requests on state.",
        "Check your proposed rule when the desk is exactly full and when a request is rejected.",
      ],
    },
    {
      id: "tutor",
      type: "AI_TUTOR_PANEL",
      title: "Optional learning coach",
      text: "Choose a checkpoint and ask for the next hint or an explanation. The coach uses the work you have saved or submitted. AI is optional; approved hints always remain available.",
    },
  ],
});
