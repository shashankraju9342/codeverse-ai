import { interactiveSchema } from "../../../lib/interactive/schema";
import { stackBracketSimulation } from "../../../lib/interactive/dsa-simulation";

const bracketPrompt =
  "Read a string of brackets '()[]{}' from the first line of input. Using a stack, check whether all brackets are balanced (properly nested and closed in correct order). Print valid or invalid on a single line. An empty string is valid.";

const bracketTests = [
  {
    name: "Standard balanced",
    stdin: "()[]{}\n",
    expected: "valid\n",
    hidden: false,
  },
  {
    name: "Mismatched closing",
    stdin: "(]\n",
    expected: "invalid\n",
    hidden: false,
  },
  {
    name: "Empty string",
    stdin: "\n",
    expected: "valid\n",
    hidden: true,
  },
  {
    name: "Leftover opening bracket",
    stdin: "(((\n",
    expected: "invalid\n",
    hidden: true,
  },
  {
    name: "Premature closing underflow",
    stdin: ")(\n",
    expected: "invalid\n",
    hidden: true,
  },
  {
    name: "Deeply nested",
    stdin: "{[()]}\n",
    expected: "valid\n",
    hidden: true,
  },
];

const postfixTests = [
  {
    name: "Add then multiply",
    stdin: "3 4 + 2 *\n",
    expected: "14\n",
    hidden: false,
  },
  {
    name: "Combined expression",
    stdin: "5 1 2 + 4 * + 3 -\n",
    expected: "14\n",
    hidden: false,
  },
  {
    name: "Single operand",
    stdin: "42\n",
    expected: "42\n",
    hidden: true,
  },
  {
    name: "Subtraction order",
    stdin: "10 3 -\n",
    expected: "7\n",
    hidden: true,
  },
  {
    name: "Two multiplications and sum",
    stdin: "2 3 * 4 5 * +\n",
    expected: "26\n",
    hidden: true,
  },
];

export const interactiveDsa = interactiveSchema.parse({
  schemaVersion: 1,
  version: 1,
  status: "DRAFT",
  title: "Stacks, Queues, and State Invariants",
  blocks: [
    {
      id: "concept",
      type: "CONCEPT",
      title: "LIFO, FIFO, and State Invariants",
      text: "A stack is Last-In, First-Out (LIFO): elements are pushed and popped from the same end in O(1) time. A queue is First-In, First-Out (FIFO): elements are enqueued at the tail and dequeued from the head in O(1) time. When validating balanced brackets or evaluating expressions, a stack enforces nested structure through a state invariant: at every step, the stack holds exactly the unmatched opening elements in arrival order.",
      narration: "NOT_RECORDED",
    },
    {
      id: "sim",
      type: "VISUAL_SIMULATION",
      title: "Visual Stack: Trace Bracket Matching",
      kind: "STACK",
      capacity: 6,
      initialElements: [],
      steps: stackBracketSimulation(),
    },
    {
      id: "predict",
      type: "OUTPUT_PREDICTION",
      title: "Predict the Stack State",
      exerciseId: "interactive-dsa-predict",
      required: true,
      prompt:
        "A stack starts empty. We execute: push(4), push(8), pop(), push(2), push(9), pop(). What are the remaining elements from bottom to top? Enter comma-separated values without spaces (e.g. 1,2).",
      code: "stack = []\nstack.append(4)\nstack.append(8)\nstack.pop()\nstack.append(2)\nstack.append(9)\nstack.pop()",
      acceptedAnswers: ["4,2"],
      hints: [
        "Track the stack state after each push and pop in order.",
        "Remember LIFO: pop() removes the most recently pushed element.",
        "8 is popped by the first pop(), and 9 is popped by the second pop(). What remains?",
      ],
    },
    {
      id: "guided",
      type: "CODE_CHALLENGE",
      title: "Build a Balanced Brackets Validator",
      exerciseId: "interactive-dsa-guided",
      required: true,
      language: "python",
      prompt: bracketPrompt,
      starterCode:
        's = input().strip()\n# Use a list as a stack to validate brackets.\n# Print "valid" or "invalid".\n',
      tests: bracketTests,
      hints: [
        "Which brackets represent new open scopes, and which must close an existing scope?",
        "When a closing bracket arrives, compare it against the top of the stack. What if the stack is already empty?",
        "After the loop finishes reading the string, check if any open brackets remain unclosed.",
      ],
    },
    {
      id: "debug",
      type: "DEBUG_CHALLENGE",
      title: "Repair an Incomplete Termination Check",
      exerciseId: "interactive-dsa-debug",
      required: true,
      language: "python",
      prompt:
        bracketPrompt +
        " This code works for some inputs, but incorrectly accepts strings with leftover unclosed opening brackets (such as '(' or '(()'). Find and repair the bug.",
      starterCode:
        's = input().strip()\npairs = {")": "(", "}": "{", "]": "["}\nstack = []\nok = True\nfor ch in s:\n    if ch in "({[":\n        stack.append(ch)\n    elif ch in pairs:\n        if not stack or stack.pop() != pairs[ch]:\n            ok = False\n            break\n# Bug: accepts non-empty stack when no mismatch occurred\nif ok:\n    print("valid")\nelse:\n    print("invalid")\n',
      tests: bracketTests,
      hints: [
        "What does it mean if the loop completes without a mismatch, but stack still contains elements?",
        "Consider the input '(': ok is True, but the bracket was never closed.",
        "Require both ok is True AND len(stack) == 0 before printing valid.",
      ],
    },
    {
      id: "independent",
      type: "CODE_CHALLENGE",
      title: "Transfer: Evaluate Postfix Arithmetic",
      exerciseId: "interactive-dsa-independent",
      required: true,
      language: "python",
      prompt:
        "Read space-separated tokens of a postfix (Reverse Polish Notation) arithmetic expression from stdin. Operands are integers; operators are +, -, *. Evaluate the expression using a stack and print the single final integer result. Note: for subtraction, b is popped first and a is popped second; compute a - b.",
      starterCode:
        "# Read space-separated tokens, evaluate postfix expression, and print result.\n",
      tests: postfixTests,
      hints: [
        "When you see an integer token, push it onto the operand stack.",
        "When you see an operator, pop b, pop a, compute a op b, and push the result.",
        "After all tokens are processed, the stack holds the final result: pop and print it.",
      ],
    },
    {
      id: "concept-check",
      type: "KNOWLEDGE_CHECK",
      title: "Explain the Stack Invariant",
      exerciseId: "interactive-dsa-concept",
      required: true,
      prompt:
        "In a balanced bracket validator, what invariant does the stack maintain throughout iteration?",
      options: [
        "The stack holds exactly the unmatched opening brackets in arrival order.",
        "The stack must always contain at least one bracket until the end.",
        "The stack size increases on every character.",
        "Closing brackets are pushed and opening brackets are popped.",
      ],
      acceptedAnswers: [
        "The stack holds exactly the unmatched opening brackets in arrival order.",
      ],
      hints: [
        "An invariant is a condition that remains true after every processed token.",
        "Notice that only opening brackets are stored, and each closing bracket removes its corresponding partner.",
        "When the entire string is valid and finished, no unmatched opening brackets remain, so the stack is empty.",
      ],
    },
    {
      id: "tutor",
      type: "AI_TUTOR_PANEL",
      title: "Optional DSA Learning Coach",
      text: "Ask questions about stack operations, empty checks, bracket pairs, or postfix evaluation. The coach uses your saved code and provides progressive Socratic guidance without revealing answers.",
    },
  ],
});

