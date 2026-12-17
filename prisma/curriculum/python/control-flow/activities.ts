// Seed/reviewer data only: never import answer keys into learner client components.
export const pythonFlowModuleId = "python-control-flow";
export const pythonFlowTitle = "Python Control Flow, Functions, and Testing";
export const pythonFlowOutcomes = [
  "Trace ordered booking requests and prove loop termination",
  "Implement reusable functions with consistent contracts and no hidden output",
  "Separate parsing, booking rules, state transitions and receipts",
  "Reject invalid and excessive bookings while accepting exact remaining capacity",
  "Detect boundary and shared-state defects with automated local tests",
  "Deliver and explain an independently reviewed multi-workshop CLI",
];
export const pythonFlowArticles = [
  {
    file: "loops",
    title: "Loops and Program State",
    objectives: [
      pythonFlowOutcomes[0],
      "Use for, while, range, enumerate, break and continue safely",
    ],
  },
  {
    file: "functions",
    title: "Functions and Contracts",
    objectives: [
      pythonFlowOutcomes[1],
      "Distinguish parameters, returns, scope, preconditions and postconditions",
    ],
  },
  {
    file: "design",
    title: "Program Design",
    objectives: [
      pythonFlowOutcomes[2],
      "Refactor the booking receipt into independently testable units",
    ],
  },
  {
    file: "testing",
    title: "Debugging and Automated Testing",
    objectives: [
      pythonFlowOutcomes[4],
      "Distinguish expected rejections from defects and test mutation explicitly",
    ],
  },
];
type Exercise = {
  title: string;
  kind: string;
  topic: string;
  statement: string;
  hints: string[];
  acceptedAnswers: string[];
  explanation: string;
  referenceSolution: string;
  evaluationMode: "EXACT" | "REVIEW";
  required: boolean;
  starterCode: string;
};
const exact = (
  title: string,
  kind: string,
  topic: string,
  statement: string,
  answer: string,
  hint: string,
  explanation: string,
): Exercise => ({
  title,
  kind,
  topic,
  statement,
  acceptedAnswers: [answer],
  hints: [hint],
  explanation,
  referenceSolution: answer,
  evaluationMode: "EXACT",
  required: true,
  starterCode: "",
});
const review = (
  title: string,
  topic: string,
  statement: string,
  starterCode: string,
  hint: string,
  explanation: string,
  referenceSolution: string,
): Exercise => ({
  title,
  kind: "CODE",
  topic,
  statement,
  starterCode,
  acceptedAnswers: [],
  hints: [hint],
  explanation,
  referenceSolution,
  evaluationMode: "REVIEW",
  required: true,
});
export const pythonFlowExercises: Record<string, Exercise[]> = {
  loops: [
    exact(
      "Trace a request queue",
      "OUTPUT",
      "Loop state",
      "Capacity is 4. Process [1, 5, 0, 3] in order, accepting positive counts no greater than remaining. Submit the remaining seats AFTER EACH request as comma-separated integers without spaces.",
      "3,3,3,0",
      "Rejected requests leave the balance unchanged.",
      "One seat is accepted, five and zero are rejected, and the final three exactly fill the workshop.",
    ),
    exact(
      "Repair a while boundary",
      "FIX_BUG",
      "Termination",
      "For index starting at zero and incremented once before any continue, repair while index <= len(requests). Submit only the condition using index and len(requests).",
      "index < len(requests)",
      "The last valid index is len(requests) - 1.",
      "The strict upper bound skips an empty queue and avoids indexing past the last request.",
    ),
    review(
      "Implement ordered count processing",
      "Loop state",
      "Implement process_counts(capacity, requests) -> (remaining, decisions). Preconditions: capacity is a nonnegative integer; requests is a list of integers. Return one bool per request, reject nonpositive/excessive counts, do not print or mutate requests. Include checks for [], [-1, 0], [4, 1] and [5, 1] at capacity 4 and a termination explanation.",
      "def process_counts(capacity: int, requests: list[int]) -> tuple[int, list[bool]]:\n    # Return final seats and one decision per request.\n    pass\n",
      "Initialize state outside the loop and subtract only on acceptance.",
      "A for loop terminates after consuming the finite queue; rejection must not break it. Empty input returns (capacity, []).",
      "def process_counts(capacity: int, requests: list[int]) -> tuple[int, list[bool]]:\n    remaining = capacity\n    decisions = []\n    for quantity in requests:\n        ok = 0 < quantity <= remaining\n        if ok:\n            remaining -= quantity\n        decisions.append(ok)\n    return remaining, decisions\n\n# Reviewer: require checks yielding (4, []), (4, [False, False]),\n# (0, [True, False]), (3, [False, True]); verify input preservation.\n",
    ),
  ],
  functions: [
    exact(
      "Predict a missing return",
      "OUTPUT",
      "Return values",
      "def valid(q): returns True only inside if q > 0 and otherwise reaches the end. What does print(valid(0)) display? Submit the Python value.",
      "None",
      "Reaching the end of a function supplies an implicit return value.",
      "Falling through returns None, so this validator violates a contract promising a boolean on every path.",
    ),
    exact(
      "Separate return from output",
      "OUTPUT",
      "Pure functions",
      "A pure receipt_total returns quantity * price_cents. total = receipt_total(3, 125); print(total). Submit the single integer printed.",
      "375",
      "Arguments supply values; return carries their product back.",
      "The caller prints 375 integer cents. Formatting 3.75 belongs to the presentation layer.",
    ),
    review(
      "Implement a consistent booking validator",
      "Function contracts",
      "Implement validate_booking(quantity: object, remaining: int) -> tuple[bool, str]. Reject non-int/bool, zero and negative quantities with invalid_quantity, excessive counts with insufficient_seats, otherwise accepted. Invalid remaining configuration raises ValueError. Include boundaries, True, text and a no-output check. Do not print.",
      "def validate_booking(quantity: object, remaining: int) -> tuple[bool, str]:\n    # Return (ok, reason); check the remaining precondition.\n    pass\n",
      "type(quantity) is int excludes booleans. Check quantity validity before available seats.",
      "Every normal return is a pair; an invalid remaining precondition is distinct from expected customer rejection.",
      "def validate_booking(quantity: object, remaining: int) -> tuple[bool, str]:\n    if type(remaining) is not int or remaining < 0:\n        raise ValueError('remaining must be a nonnegative integer')\n    if type(quantity) is not int or quantity <= 0:\n        return False, 'invalid_quantity'\n    if quantity > remaining:\n        return False, 'insufficient_seats'\n    return True, 'accepted'\n\n# Reviewer: require exact-capacity acceptance, sold-out rejection, consistent tuples,\n# no stdout, invalid type checks and an explanation of local scope.\n",
    ),
  ],
  design: [
    exact(
      "Predict a shallow-copy bug",
      "OUTPUT",
      "State ownership",
      "catalog = {'python': {'remaining': 4}}; new = catalog.copy(); new['python']['remaining'] -= 1; print(catalog['python']['remaining']). Submit the integer output.",
      "3",
      "The nested record is still the same object.",
      "copy duplicates the outer dictionary only. Mutating the shared nested record also changes catalog.",
    ),
    exact(
      "Classify empty text",
      "SHORT",
      "Separation of concerns",
      "Which layer turns empty count text into None: parsing, booking, or formatting? Submit one of those words.",
      "parsing",
      "A representation must be converted before business validation.",
      "Parsing maps invalid integer text to None; booking then returns invalid_quantity for a known workshop.",
    ),
    review(
      "Refactor the multi-workshop booking core",
      "Program design",
      "Implement book and process_requests using the project contract: fresh catalog and records, consistent six-field results, per-workshop cents, unknown/invalid/excess precedence, one result per ordered request. Include the python:3, web:2, python:2, python:1, web:1 trace, input-preservation checks and a comment explaining the I/O boundary. Use local tests; code is reviewed, not automatically executed for credit.",
      "def book(catalog: dict, workshop: str, quantity: object) -> tuple[dict, dict]:\n    pass\n\ndef process_requests(catalog: dict, requests: list[tuple[str, object]]) -> tuple[dict, list[dict]]:\n    pass\n",
      "Copy each integer-only record; call book with the latest returned state; allocate a new result each time.",
      "A rejected request leaves seats unchanged while later requests still run. Earlier receipts remain snapshots, and copying keeps callers independent.",
      "Reviewer guide: compare with prisma/curriculum/python/control-flow/reference/booking.py. Expected ok values: [True, True, False, True, False]; remaining: [1, 0, 1, 0, 0]; cents: [375, 400, 0, 125, 0]. Both final balances are zero. Require all six result fields on every branch, copied nested records even for rejections/empty queues, original inputs unchanged, and no input/print/file operations in core functions. See the project answer key for detailed rejection and configuration expectations.",
    ),
  ],
  testing: [
    exact(
      "Detect the exact-capacity defect",
      "SHORT",
      "Boundary analysis",
      "The bug accepts only 0 < quantity < remaining. With remaining 3, which positive quantity isolates the changed boundary? Submit one integer.",
      "3",
      "Choose a value accepted by the contract but rejected by the strict inequality.",
      "Exactly three seats should succeed and leave zero; testing one seat cannot distinguish these two implementations.",
    ),
    exact(
      "Predict repeated bookings",
      "OUTPUT",
      "State transitions",
      "Start with 3 seats and request [2, 2, 1] in order. Submit each acceptance boolean as True/False, comma-separated without spaces.",
      "True,False,True",
      "After the first request, only one seat remains.",
      "The second request is expected rejection and leaves one; the last accepts exactly one. Final remaining is zero.",
    ),
    review(
      "Submit boundary and mutation tests",
      "Automated tests",
      "Write at least eight meaningful automated tests for the project core and parser, using unittest or locally installed pytest. Cover empty queues, negative/zero/type-invalid quantities, exact capacity, sold out, unknown IDs, repeated requests, two independent workshops, receipts and mutation. Add a third workshop as data only. Include actual local command/output and one failing-before/passing-after bug explanation in comments. If unable to run locally, label evidence unrun and request reviewer help; do not invent a pass.",
      "import unittest\nfrom booking import book, process_requests, parse_count, format_receipt\n\nclass BookingTests(unittest.TestCase):\n    def test_exact_capacity(self):\n        # Arrange fresh state, call the core, assert result AND state.\n        pass\n",
      "Use independent expected values. Mutate returned state after rejection/empty input to reveal aliases.",
      "Tests should fail for >= instead of >, repeated use of original capacity, a shallow outer copy and one shared result dictionary. Expected booking rejection is asserted as a successful test outcome.",
      "Reviewer guide: reference/test_booking.py contains a runnable 14-test suite. Require explicit oracles for [] (unchanged independent state), -1/0/True/'2'/2.0/None (invalid_quantity), capacity (accepted), capacity+1 and sold-out (insufficient_seats), unknown ID (remaining None), ordered repeated bookings, cents including 0.05, and returned/input independence. Third workshop sql:1 at 305 cents succeeds once and leaves web untouched. Verify stated local evidence and a regression that fails under the reported old bug; pending evidence cannot be represented as execution by CodeVerse.",
    ),
  ],
};

const short = (prompt: string, answer: string, explanation: string, topic: string) => ({
  kind: "OUTPUT",
  prompt,
  options: [] as string[],
  correct: 0,
  answerKey: [answer],
  marks: 1,
  explanation,
  topic,
});
const mcq = (
  prompt: string,
  options: string[],
  correct: number,
  explanation: string,
  topic: string,
) => ({
  kind: "MCQ",
  prompt,
  options,
  correct,
  marks: 1,
  explanation,
  topic,
});
export const pythonFlowQuestions = [
  short(
    "How many iterations occur in for i in range(1, 4)? Submit an integer.",
    "3",
    "The values are 1, 2, 3; the stop value 4 is excluded.",
    "Loops",
  ),
  short(
    "Start with 5 seats and process [2, 4, 3] using the inclusive booking rule. How many seats remain?",
    "0",
    "Two leaves three, four is rejected, and three fills the remaining seats.",
    "Loop state",
  ),
  mcq(
    "A while loop hits continue before its only index increment. What is the likely defect?",
    [
      "The same item may repeat forever",
      "The list is automatically shortened",
      "Python always increments index",
    ],
    0,
    "continue skips the increment; if the same condition stays true, the loop makes no progress.",
    "Termination",
  ),
  mcq(
    "Which behavior satisfies a validator contract promising (bool, str) without output?",
    [
      "Print a reason and fall through",
      "Return a pair on every normal path",
      "Return False or a message string",
    ],
    1,
    "One consistent return shape allows callers to unpack without inspecting unrelated output.",
    "Contracts",
  ),
  short(
    "What value is returned when a Python function reaches its end without return?",
    "None",
    "Implicit None is often a defect when a function promises a boolean or a result record.",
    "Returns",
  ),
  mcq(
    "Do Python type hints automatically reject a string passed to an int parameter?",
    ["Yes, before the function runs", "Only inside a loop", "No, runtime checks are still needed"],
    2,
    "Annotations document types for readers and tools; Python does not enforce them as argument validation.",
    "Type hints",
  ),
  mcq(
    "Which design best prepares the CLI for later JSON persistence?",
    [
      "Write files inside validate_booking",
      "Return new catalog state and keep loading/saving at the boundary",
      "Use a global dictionary in every function",
    ],
    1,
    "Explicit state returned by the core can later be loaded or saved by a separate adapter.",
    "Program design",
  ),
  short(
    "original = {'w': {'remaining': 2}}; copied = original.copy(); copied['w']['remaining'] = 0. What does print(original['w']['remaining']) output?",
    "0",
    "The nested dictionary is shared even though the outer dictionary was copied.",
    "Mutation",
  ),
  mcq(
    "At remaining = 0, which customer request is accepted?",
    ["0", "1", "Neither"],
    2,
    "Zero is not a positive quantity and one exceeds remaining; sold out never accepts a request.",
    "Boundaries",
  ),
  mcq(
    "A test receives insufficient_seats for a request above capacity, with no state change. What is this?",
    [
      "An expected rejection that should pass the test",
      "Always a test failure",
      "An unhandled exception",
    ],
    0,
    "The test passes when the implementation correctly rejects demand outside the booking contract.",
    "Testing",
  ),
  short(
    "How many result records should process_requests(catalog, []) return? Submit an integer.",
    "0",
    "An empty valid queue has no requests, so it produces zero results and independent unchanged state.",
    "Empty input",
  ),
  mcq(
    "Which evidence can this module truthfully require for Python unit tests?",
    [
      "Browser pytest output automatically graded by CodeVerse",
      "Actual local unittest/pytest output reviewed with source",
      "Only a screenshot of one successful booking",
    ],
    1,
    "This module uses local test execution and human review; it adds no browser pytest runner or automatic project grader.",
    "Test evidence",
  ),
];

export const pythonFlowRoadmap = [
  "Files, JSON, and exceptions",
  "Python modules, packages, and typing",
  "Iterators, generators, and decorators",
  "Profiling, performance, and async I/O",
  "Advanced Python application capstone",
];
export const pythonFlowProject = {
  id: "python-workshop-cli-v2",
  slug: "python-workshop-cli-v2",
  title: "Workshop Booking CLI v2",
  description:
    "Extend the original workshop booking receipt into a reliable multi-workshop CLI with explicit contracts, independent state, receipts and automated local tests. Completion requires human review.",
  level: "Beginner",
  technologies: ["Python", "unittest", "pytest (optional, local)"],
  hours: 6,
  milestones: [
    "Specify catalog/request/result contracts and trace the five-request acceptance sequence",
    "Implement pure validation, booking transitions, ordered batches and receipts",
    "Add the terminal shell and independent third-workshop extension",
    "Submit automated boundary/mutation tests, reproducible evidence and one regression explanation",
  ],
  rubric: [
    "Correctness: 40% — ordered multi-workshop state 20; consistent results 10; receipts 10",
    "Edge-case handling: 25% — invalid inputs 10; exact-full/sold-out/empty queues 10; independent calls 5",
    "Code organization: 20% — separate terminal I/O 10; contracts and explicit state ownership 10",
    "Tests and explanation: 15% — reproducible boundary/regression evidence 10; explanation and independent extension 5",
  ],
  brief: {
    objectives: pythonFlowOutcomes,
    prerequisites: [
      "Variables, Data Types, and Operators",
      "Workshop booking receipt project",
      ...pythonFlowArticles.map((a) => a.title),
    ],
    requirements: [
      "Support multiple workshops identified by stable string IDs",
      "Give each workshop its own capacity, remaining seats and integer-cent price",
      "Process an ordered sequence of booking requests, including an empty sequence",
      "Reject invalid and excessive bookings without changing seats or charging money",
      "Return the same six result fields for every normal booking decision",
      "Generate booking receipts with exact integer-cent totals and two decimal digits",
      "Keep booking rules and receipt formatting separate from terminal input/output",
      "Provide automated unit tests and actual local execution evidence",
      "Accept exactly remaining capacity and reject further bookings once sold out",
      "Avoid shared-state bugs across inputs, returned catalogs, workshop records and receipts",
    ],
    architecture:
      "Parsing -> booking core -> receipt text -> terminal shell. book returns new state; process_requests carries it forward. Files and JSON belong to a future boundary adapter.",
    stack: [
      "Python 3.10+ locally",
      "unittest (built in); pytest optional locally",
      "Text editor and terminal",
    ],
    starterResources: [
      "Reuse parse_count, validate_booking and integer-cent receipts from the previous project and these lessons",
      "https://docs.python.org/3/library/unittest.html",
    ],
    testing: [
      "Empty requests and empty catalog",
      "Empty/nonnumeric/decimal count text",
      "Negative, zero, boolean and non-integer quantities",
      "One seat, exact capacity and capacity plus one",
      "Sold-out and repeated bookings",
      "Unknown workshop and deterministic rejection precedence",
      "Independent workshop balances, input preservation and receipt snapshots",
      "Third workshop added through data only",
    ],
    commonMistakes: [
      "Breaking on the first rejection",
      "Resetting capacity each iteration",
      "Using a shallow outer copy for nested records",
      "Mutating during validation or receipt formatting",
      "Claiming test execution without observed evidence",
    ],
    completionCriteria: [
      "Submit all four milestones with source, contracts, tests and explanation",
      "Reviewer requires at least 80/100 and every required behavior; records category scores in feedback",
      "Submission alone is pending review; rubric scoring is a human procedure, not an automated platform calculation",
    ],
    stretchGoals: [
      "Add a fourth workshop using configuration only",
      "Describe load/save adapter signatures for the next module without embedding file I/O in booking logic",
    ],
    nextModuleRoadmap: pythonFlowRoadmap.map((title, index) => `${index + 1}. ${title} (planned)`),
  },
};
