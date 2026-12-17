// Server-side seed data. Never import answer keys or references into client components.
export const dsaModuleId = "dsa-array-search";
export const dsaTitle = "Array Search: Contracts, Invariants, and Tests";
export const dsaOutcomes = [
  "Specify and validate a dense finite-number array contract without coercion",
  "Implement first-match linear search and justify its loop invariant",
  "Trace a half-open lower-bound search and explain termination with duplicates",
  "Distinguish search-core cost from validation and preprocessing costs",
  "Design boundary, invalid-input and non-mutation tests that expose plausible bugs",
  "Deliver a reviewed search tool with reproducible evidence and explicit limitations",
];
export const dsaArticles = [
  {
    file: "contracts",
    title: "Array contracts and safe boundaries",
    position: 0,
    objectives: [
      "Distinguish indices from values",
      "Reject invalid inputs while accepting empty arrays",
    ],
  },
  {
    file: "linear",
    title: "Linear search and loop invariants",
    position: 1,
    objectives: ["Implement a first-match scan", "Count comparisons and justify early returns"],
  },
  {
    file: "binary",
    title: "Binary search with shrinking intervals",
    position: 3,
    objectives: [
      "Trace lower-bound search with duplicates",
      "Repair termination and exact-match bugs",
    ],
  },
  {
    file: "testing",
    title: "Testing search contracts and debugging failures",
    position: 4,
    objectives: [
      "Choose tests that distinguish plausible bugs",
      "Preserve input and document actual test evidence",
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
  hint: string,
  answer: string,
  explanation: string,
): Exercise => ({
  title,
  kind,
  topic,
  statement,
  hints: [hint],
  acceptedAnswers: [answer],
  explanation,
  referenceSolution: answer,
  evaluationMode: "EXACT",
  required: true,
  starterCode: "",
});
export const dsaExercises: Record<string, Exercise[]> = {
  contracts: [
    exact(
      "Separate positions from values",
      "OUTPUT",
      "Array contracts",
      "For [6, 6, 9, -1], return the first matching INDEX for target 6. Submit one integer.",
      "Indexing starts at zero; the value itself is not the answer.",
      "0",
      "The first element matches at index zero. The second duplicate does not change the first-match result.",
    ),
    exact(
      "Repair the validator bound",
      "FIX_BUG",
      "Array boundaries",
      "Repair only the condition in for (let i = 0; i <= items.length; i++). Submit the condition using i and items.length.",
      "The greatest valid element index is one less than length.",
      "i < items.length",
      "A strict upper bound avoids reading items[length] and correctly skips an empty array.",
    ),
  ],
  linear: [
    exact(
      "Count search comparisons",
      "OUTPUT",
      "Linear search",
      "firstIndex scans [6, 1, 6, 2, 6] for 2 from the left. How many element-to-target comparisons occur? Submit one integer.",
      "Count the successful comparison as well as the earlier failures.",
      "4",
      "The inspected indices are 0, 1, 2, 3. Four comparisons return index 3; index and count differ by one.",
    ),
    {
      title: "Implement countMatches",
      kind: "CODE",
      topic: "Loop invariants",
      statement:
        "Implement countMatches(values, target) for already validated dense finite-number arrays. Return the number of matches without mutation. Include tests for [], absent targets and duplicates on inputs of your choice. This optional implementation is reviewed by a person, not executed for grading.",
      hints: ["Accumulate a count; do not return from the loop after a first match."],
      acceptedAnswers: [],
      evaluationMode: "REVIEW",
      required: false,
      starterCode:
        "function countMatches(values, target) {\n  // Count every matching element.\n}\n",
      referenceSolution:
        "function countMatches(values, target) {\n  let count = 0;\n  for (let i = 0; i < values.length; i++) {\n    if (values[i] === target) count++;\n  }\n  return count;\n}",
      explanation:
        "Reviewer: require zero for empty/absent input, all duplicate occurrences counted, and no writes to input. Ask the learner to explain that count equals matches in the processed prefix. Accept equivalent implementations.",
    },
  ],
  binary: [
    exact(
      "Trace midpoint indices",
      "OUTPUT",
      "Binary search",
      "Trace the lesson's lowerBound on [1, 3, 3, 8, 10, 12] for target 8. Submit visited mid indices separated by commas without spaces.",
      "Start low=0, high=6; equality updates high.",
      "3,1,2",
      "mid=3 sets high=3; mid=1 sets low=2; mid=2 sets low=3. Bounds meet at index 3.",
    ),
    exact(
      "Repair a stalled interval",
      "FIX_BUG",
      "Termination",
      "In the less-than branch, low = mid stalls for [2] and target 3. Submit the corrected assignment without a semicolon.",
      "The midpoint was ruled out, so exclude it as well.",
      "low = mid + 1",
      "With a one-element interval, mid equals low. Adding one removes that candidate and strictly reduces the width.",
    ),
  ],
  testing: [
    exact(
      "Retrieve the validation contract",
      "OUTPUT",
      "Validation checkpoint",
      "Does [0, -2, 0] satisfy (1) dense finite-number input and (2) nondecreasing order? Submit two lowercase booleans separated by a comma without spaces.",
      "Check element types independently of their ordering.",
      "true,false",
      "All three entries are finite numbers, but the transition from 0 to -2 is descending. Validation and sortedness are distinct checks.",
    ),
    {
      title: "Submit boundary-test evidence",
      kind: "CODE",
      topic: "Testing and debugging",
      statement:
        "Submit a self-contained JavaScript test harness plus your search functions. Assert first-match results for empty/singleton/duplicate arrays, gaps, extremes, negative or decimal values; assert TypeError for invalid input and descending binary input; snapshot to check no mutation. Include the failing result from one deliberately broken implementation and its correction in comments. A reviewer must approve this required exercise before the lesson completes.",
      hints: [
        "Use a hand-derived expected result. Catch TypeError specifically. Copy the input before the call.",
      ],
      acceptedAnswers: [],
      evaluationMode: "REVIEW",
      required: true,
      starterCode:
        "function check(actual, expected, label) {\n  if (actual !== expected) throw new Error(label);\n}\n// Add your public search wrapper, cases, and actual output as comments.\n",
      referenceSolution:
        "Reviewer guide: check(search([2, 4, 4], 4, 'binary'), 1, 'first duplicate'); check(search([2, 4, 4], 3, 'binary'), -1, 'gap'); check(search([], 3, 'linear'), -1, 'empty'). Require singleton, extremes, negatives/decimals and copied-input checks too. Invalid input cases: null, ['2'], Array(1), [NaN], [Infinity], invalid target, unknown mode and descending binary input. Catch TypeError explicitly. Confirm the buggy version actually fails at least one assertion, then accept equivalent corrected code and reproducible evidence. Do not infer a grade from claimed output alone.",
      explanation:
        "Tests must distinguish membership from insertion, verify first duplicates and preserve inputs. Review source and evidence against the contract; no automated code execution result contributes to completion.",
    },
  ],
};
const short = (kind: string, prompt: string, answer: string, explanation: string) => ({
  kind,
  prompt,
  options: [] as string[],
  correct: 0,
  answerKey: [answer],
  marks: 1,
  explanation,
  topic: "Search reasoning",
  difficulty: "Medium",
});
const choice = (prompt: string, options: string[], correct: number, explanation: string) => ({
  kind: "MCQ",
  prompt,
  options,
  correct,
  answerKey: null,
  marks: 1,
  explanation,
  topic: "Search reasoning",
  difficulty: "Medium",
});
export const dsaQuizzes = [
  {
    id: "checkpoint",
    title: "Checkpoint: contracts and linear search",
    position: 2,
    questions: [
      short(
        "OUTPUT",
        "First-match linear search of [5, 8, 5] for 5 returns which index?",
        "0",
        "Index zero is the earliest match; returning 2 would violate the first-match contract.",
      ),
      short(
        "OUTPUT",
        "How many element comparisons does a linear scan of [4, 8, 12] make for absent target 7?",
        "3",
        "Every candidate must be ruled out, so all three elements are compared before returning -1.",
      ),
      choice(
        "Why must a failure return occur after the linear-search loop?",
        [
          "The next unvisited element could match",
          "JavaScript forbids returns in loops",
          "Arrays are always sorted",
        ],
        0,
        "A mismatch rules out only the inspected element; later positions remain possible matches.",
      ),
      short(
        "DEBUG",
        "The first-match index is 0. JavaScript Boolean(index) produces what lowercase boolean?",
        "false",
        "Zero is falsy even though it represents a successful match. Compare the index explicitly with -1.",
      ),
      choice(
        "Which input meets our dense finite-number array contract?",
        ["[1, '2']", "[Infinity]", "[]", "null"],
        2,
        "The empty array is valid and needs zero element checks. Strings, infinity and non-arrays are rejected.",
      ),
      choice(
        "Which claim is a valid firstIndex loop invariant?",
        [
          "All elements match",
          "All positions before i were checked and do not match",
          "The array is sorted after i steps",
        ],
        1,
        "The processed prefix has no matches, so a match at i is necessarily the first; the search does not sort.",
      ),
    ],
  },
  {
    id: "assessment",
    title: "Assessment: search correctness and evidence",
    position: 5,
    questions: [
      short(
        "OUTPUT",
        "lowerBound([1, 4, 4, 9], 4) returns which index?",
        "1",
        "On equality the high boundary moves left, preserving the first duplicate at index 1.",
      ),
      short(
        "OUTPUT",
        "Exact first-match search of [1, 4, 9] for 6 returns what?",
        "-1",
        "The insertion position is 2, but value 9 is not equal to 6, so the exact search reports absence.",
      ),
      short(
        "DEBUG",
        "With low=0, high=1 and mid=0, the incorrect update low=mid leaves what interval width?",
        "1",
        "The width remains high-low=1, so the loop can repeat forever. Exclude mid with mid+1.",
      ),
      choice(
        "A wrapper validates all n items then runs binary search once. What is its overall worst-case time?",
        ["O(log n)", "O(n)", "O(1)"],
        1,
        "Linear validation dominates the logarithmic core. Counting only the core hides work performed by the wrapper.",
      ),
      choice(
        "Which snapshot can detect input mutation for our array of numbers?",
        [
          "const before = values",
          "const before = values.slice()",
          "const before = values.length > 0",
        ],
        1,
        "slice creates an independent shallow copy; primitive numbers suffice. An alias changes alongside the original.",
      ),
      short(
        "SHORT",
        "What JavaScript error type does our public contract require for [1, '2']? Submit the error class name.",
        "TypeError",
        "The string violates the finite-number input domain. The wrapper rejects it rather than silently coercing it.",
      ),
      choice(
        "Which evidence is required before the project contributes to completion?",
        [
          "Opening its page",
          "A successful console run alone",
          "A submitted repository and reviewer approval against the rubric",
        ],
        2,
        "Local execution is practice evidence. The persisted human approval, not a learner-supplied stdout claim, gates project completion.",
      ),
      short(
        "OUTPUT",
        "Retrieve the earlier boundary rule: how many element accesses does the validator perform for []?",
        "0",
        "At i=0 the condition i < length is already false. Empty input is valid without an element access.",
      ),
    ],
  },
];
export const dsaProject = {
  id: "dsa-search-contract-explorer",
  slug: "dsa-search-contract-explorer",
  title: "Search Contract Explorer",
  level: "Foundation",
  technologies: ["JavaScript"],
  hours: 4,
  description:
    "Build and test a small search library with explicit contracts, explain its costs, and submit reproducible evidence for human review.",
  milestones: [
    "Specify the public contract and hand-trace two cases",
    "Implement validation and both search modes",
    "Run boundary, invalid-input and mutation checks",
    "Document one repaired bug and submit the repository",
  ],
  rubric: [
    "Contract and validation: 20 points, 5 each for array/element validation (including holes), finite target, mode validation, and sortedness rejection in binary mode.",
    "Search correctness: 30 points, 5 each for empty, singleton, first duplicate, absent gap, below/above extremes, and negative/decimal cases; both modes must agree on sorted valid inputs.",
    "Input preservation and structure: 15 points, 5 each for unchanged input, separate validator/core/output functions, and explicit first-match or -1 results.",
    "Reproducible test evidence: 20 points, 5 each for assertions against expected outputs, invalid-input TypeError checks, copied-input checks, and documented failing-then-fixed evidence.",
    "Reasoning and README: 15 points, 5 each for runnable setup commands, linear/binary invariants, and O(n) validation versus O(log n) binary-core analysis.",
  ],
  brief: {
    objectives: dsaOutcomes,
    prerequisites: [
      "Complete the four array-search lessons and both quizzes",
      "Use JavaScript functions, loops, arrays and strict equality",
    ],
    requirements: [
      "Expose search(values, target, mode), where mode is exactly 'linear' or 'binary'; return the first matching index or -1.",
      "Accept dense finite-number arrays (including empty arrays) and finite numeric targets. Throw TypeError for non-arrays, holes, non-number elements, NaN, infinity, invalid targets and unknown modes.",
      "Binary mode must reject descending adjacent values with TypeError; linear mode accepts unsorted valid arrays. Do not sort or mutate the caller's array.",
      "Implement your own linear scan and lower-bound core; do not use indexOf/findIndex/includes to implement search. They may be used as independent test oracles.",
      "Supply assertions, hand traces, actual observed output, and a README. No UI, deployment or external packages are required.",
    ],
    architecture:
      "Public validation -> selected search core -> exact membership check -> demonstration output. The input array remains owned by the caller.",
    stack: [
      "Plain JavaScript",
      "CodeVerse JavaScript console practice or local Node.js",
      "Repository with search.js, search-tests.js and README",
    ],
    starterResources: [
      "Begin with an empty search function and write contract cases before implementation. For QuickJS use a single self-contained file; Node-specific imports are unsupported there.",
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array",
    ],
    exampleBehavior: [
      "search([3, 1, 3], 3, 'linear') -> 0",
      "search([1, 3, 3, 8], 3, 'binary') -> 1",
      "search([1, 3, 8], 5, 'binary') -> -1",
      "search([], 5, 'binary') -> -1",
      "search([3, 1], 1, 'binary') -> TypeError",
    ],
    testing: [
      "Check empty and singleton arrays, duplicates, targets below/above all values, an absent gap, negative/decimal values and no mutation.",
      "Reject null, ['2'], Array(1), [NaN], [Infinity], NaN target, string target, unknown mode and descending binary input.",
      "Run node search-tests.js locally or a combined script in JavaScript console mode; capture real results. Console output is not an automatic grade.",
    ],
    commonMistakes: [
      "Reporting an insertion index as a match",
      "Returning the last duplicate",
      "Sorting in place or comparing two aliases",
      "Calling a validating wrapper logarithmic",
      "Claiming browser practice output is a hidden-test grade",
    ],
    completionCriteria: [
      "Submit every milestone, an HTTPS repository URL and an explanation through the existing project form.",
      "Reviewer scores each rubric item in feedback. At least 80/100 AND all specified correctness/invalid-input/non-mutation cases must pass before approval. Otherwise request revision. The application stores approval and feedback, not an automatic numeric rubric grade.",
    ],
    stretchGoals: [
      "After passing, design a validate-once API for repeated queries and explain how to prevent later mutation from invalidating sortedness. This extension is optional and not needed for completion.",
    ],
  },
};
