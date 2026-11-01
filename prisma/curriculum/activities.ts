export type Exercise = {
  title: string;
  kind: string;
  topic: string;
  statement: string;
  answer: string;
  hint: string;
  explanation: string;
  starter?: string;
  reference?: string;
  review?: boolean;
};
export const pythonExercises: Exercise[][] = [
  [
    {
      title: "Trace reassignment",
      kind: "PREDICT_OUTPUT",
      topic: "Assignment",
      statement:
        "price = 120; quantity = 3; total = price * quantity; quantity = 4. What integer does print(total) output?",
      answer: "360",
      hint: "The multiplication happened before quantity changed.",
      explanation:
        "Assignment stores the result at that moment. It does not create a live spreadsheet formula.",
      reference: "price = 120\nquantity = 3\ntotal = price * quantity\nquantity = 4\nprint(total)",
    },
    {
      title: "Repair the receipt",
      kind: "FIX_BUG",
      topic: "Assignment",
      statement:
        "After quantity changes to 4, recompute total using price and quantity. Enter the complete assignment, using the existing names.",
      answer: "total = price * quantity",
      hint: "The name receiving the value belongs on the left of =.",
      explanation: "Re-evaluating the multiplication updates total to reflect the new quantity.",
      starter: "price = 120\nquantity = 4\n# Recompute total below",
      reference: "total = price * quantity",
    },
  ],
  [
    {
      title: "Seat the remaining learners",
      kind: "FILL_CODE",
      topic: "Integer arithmetic",
      statement:
        "17 learners need cars with 3 seats each. Enter the number of cars required, including the partially filled car.",
      answer: "6",
      hint: "Five cars seat only fifteen learners.",
      explanation:
        "The ceiling of 17/3 is 6. For positive integers, (learners + seats - 1) // seats gives this result.",
      reference: "learners = 17\nseats = 3\nprint((learners + seats - 1) // seats)",
    },
    {
      title: "Negative floor division",
      kind: "PREDICT_OUTPUT",
      topic: "Integer arithmetic",
      statement: "What integer does Python print for -7 // 3?",
      answer: "-3",
      hint: "Floor moves toward negative infinity.",
      explanation:
        "The mathematical quotient is about -2.333. Its floor is -3; truncating toward zero would be different.",
      reference: "print(-7 // 3)",
    },
  ],
  [
    {
      title: "Convert ticket input",
      kind: "FILL_CODE",
      topic: "Conversion",
      statement:
        "raw_count contains the string '3'. Enter an expression using int to convert raw_count to an integer.",
      answer: "int(raw_count)",
      hint: "Call the conversion function around the existing variable.",
      explanation:
        "int parses valid whole-number text. Adding the text directly would concatenate strings or fail with mixed types.",
      starter: "raw_count = '3'\n# Write the conversion expression",
      reference: "int(raw_count)",
    },
    {
      title: "A truthy trap",
      kind: "PREDICT_OUTPUT",
      topic: "Conversion",
      statement: "What does print(bool('False')) output? Preserve Python's capitalization.",
      answer: "True",
      hint: "Is the string empty?",
      explanation:
        "Every nonempty string is truthy. bool does not parse the English meaning of the characters.",
      reference: "print(bool('False'))",
    },
  ],
  [
    {
      title: "Spot an alias",
      kind: "PREDICT_OUTPUT",
      topic: "Collections",
      statement: "a = [1, 2]; b = a; b.append(3). What integer does print(len(a)) output?",
      answer: "3",
      hint: "Both names refer to the same list.",
      explanation: "Assignment did not copy the list. Mutating it through b is visible through a.",
      reference: "a = [1, 2]\nb = a\nb.append(3)\nprint(len(a))",
    },
    {
      title: "Remove duplicate tags",
      kind: "PREDICT_OUTPUT",
      topic: "Collections",
      statement:
        "How many elements are in set(['python', 'java', 'python'])? Enter an integer; do not assume an iteration order.",
      answer: "2",
      hint: "A set contains distinct values.",
      explanation:
        "The repeated python value is represented once, alongside java. Sets do not provide a reliable display ordering.",
      reference: "print(len(set(['python', 'java', 'python'])))",
    },
  ],
  [
    {
      title: "Repair a boundary",
      kind: "FIX_BUG",
      topic: "Boolean logic",
      statement:
        "A booking accepts a count of 1 through 6 inclusive. Enter the chained comparison using count.",
      answer: "1 <= count <= 6",
      hint: "Both endpoints are allowed.",
      explanation:
        "Inclusive comparisons accept 1 and 6. Strict comparisons would wrongly reject those boundary values.",
      starter: "count = 6\n# Replace the faulty condition: 1 < count < 6",
      reference: "1 <= count <= 6",
    },
    {
      title: "Build a booking validator",
      kind: "IMPLEMENT_FUNCTION",
      topic: "Boolean logic",
      statement:
        "Write valid_booking(count, seats) that accepts positive counts no greater than available seats. Include checks for 0, 1, exactly seats, and seats + 1. Submit your own code for human review; it will not run here.",
      answer: "",
      hint: "Return a boolean and use <= for the upper boundary.",
      explanation:
        "The count must be positive and bounded by capacity. Tests on both sides of each boundary catch off-by-one mistakes.",
      starter: "def valid_booking(count, seats):\n    # Implement the validation\n    pass",
      reference:
        "def valid_booking(count, seats):\n    return 1 <= count <= seats\n\nassert not valid_booking(0, 6)\nassert valid_booking(1, 6)\nassert valid_booking(6, 6)\nassert not valid_booking(7, 6)",
      review: true,
    },
  ],
];
export const javaExercises: Exercise[][] = [
  [
    {
      title: "Trace a Java total",
      kind: "PREDICT_OUTPUT",
      topic: "Values and types",
      statement:
        "int price = 125; int count = 3; int total = price * count; count = 4; System.out.println(total); Enter the printed integer.",
      answer: "375",
      hint: "total was computed before count changed.",
      explanation:
        "A primitive int assignment copies the computed value. Later changing count does not automatically recalculate total.",
      reference: "int total = 125 * 3;\nSystem.out.println(total);",
    },
    {
      title: "Repair an incompatible type",
      kind: "FIX_BUG",
      topic: "Values and types",
      statement:
        'The declaration int name = "Ada" does not compile. Rewrite the declaration using the appropriate reference type and include the semicolon.',
      answer: 'String name = "Ada";',
      hint: "Java string text is represented by String.",
      explanation:
        "An int holds an integer value, while String refers to text. Java checks assignment compatibility at compilation.",
      reference: 'String name = "Ada";',
    },
  ],
  [
    {
      title: "Division before conversion",
      kind: "PREDICT_OUTPUT",
      topic: "Numeric promotion",
      statement: "double average = 7 / 2; System.out.println(average); Enter the printed value.",
      answer: "3.0",
      hint: "Both operands are int at the division step.",
      explanation:
        "Integer division produces 3, then assignment converts that result to double. Conversion after division cannot recover the fraction.",
      reference: "double average = 7 / 2;\nSystem.out.println(average);",
    },
    {
      title: "Promote before multiplying",
      kind: "FILL_CODE",
      topic: "Numeric promotion",
      statement:
        "Fill the expression for long area = ___; using 50000L and 50000, so multiplication happens with long arithmetic.",
      answer: "50000L * 50000",
      hint: "The L suffix makes one operand long before multiplication.",
      explanation:
        "Assigning an already overflowed int product to long is too late. A long operand promotes the multiplication itself.",
      reference: "long area = 50000L * 50000;",
    },
  ],
  [
    {
      title: "Compare text values",
      kind: "FIX_BUG",
      topic: "Conditions",
      statement:
        'Using the literal "student" on the left, enter a null-safe equals expression comparing the contents of role.',
      answer: '"student".equals(role)',
      hint: "Call equals on the non-null literal.",
      explanation:
        "equals compares String contents. == compares reference identity; calling equals on a possibly null variable can throw.",
      reference: '"student".equals(role)',
    },
    {
      title: "Implement an eligibility method",
      kind: "IMPLEMENT_FUNCTION",
      topic: "Conditions",
      statement:
        "Write static boolean eligible(String role, int count, int seats). Accept only role student and counts from 1 through seats. Include normal, boundary and null-role tests. Human review is required; no code runs here.",
      answer: "",
      hint: "Combine a null-safe equals check and two integer comparisons using &&.",
      explanation:
        "Short-circuit conjunction expresses that every requirement must hold. Boundary and null cases exercise assumptions hidden by normal examples.",
      starter:
        "static boolean eligible(String role, int count, int seats) {\n    // Implement\n    return false;\n}",
      reference:
        'static boolean eligible(String role, int count, int seats) {\n    return "student".equals(role) && count >= 1 && count <= seats;\n}',
      review: true,
    },
  ],
];
type Question = {
  prompt: string;
  options: string[];
  correct: number;
  explanation: string;
  kind: string;
  topic: string;
  answerKey?: string[] | number[] | { value: number; tolerance: number };
};
const mc = (
  prompt: string,
  options: string[],
  correct: number,
  explanation: string,
  topic: string,
): Question => ({ prompt, options, correct, explanation, topic, kind: "MCQ" });
export const pythonQuiz: Question[] = [
  mc(
    "After x = 2; y = x; x = 9, what is y?",
    ["2", "9", "11"],
    0,
    "y received the integer value 2; reassignment of x does not change that binding.",
    "Assignment",
  ),
  mc(
    "Which operator performs ordinary division?",
    ["//", "/", "%"],
    1,
    "/ performs ordinary division; // floors the quotient and % computes the remainder.",
    "Integer arithmetic",
  ),
  {
    ...mc(
      "Select all immutable built-in types listed.",
      ["int", "list", "str", "dict"],
      0,
      "Integers and strings are immutable. Lists and dictionaries allow mutation.",
      "Types",
    ),
    kind: "MSQ",
    answerKey: [0, 2],
  },
  {
    ...mc(
      "Assignment automatically copies a list.",
      ["True", "False"],
      1,
      "Assignment binds another name to the same list. Use an explicit copy when appropriate.",
      "Collections",
    ),
    kind: "TRUE_FALSE",
  },
  {
    ...mc(
      "What does print(7 % 3) output?",
      [],
      0,
      "Two groups of three leave a remainder of one.",
      "Integer arithmetic",
    ),
    kind: "OUTPUT",
    answerKey: ["1"],
  },
  {
    ...mc(
      "Enter the integer result of 2 ** 5.",
      [],
      0,
      "Exponentiation multiplies five factors of two, producing 32.",
      "Integer arithmetic",
    ),
    kind: "NUMERIC",
    answerKey: { value: 32, tolerance: 0 },
  },
  mc(
    "Why does int('3.5') fail?",
    [
      "int cannot parse decimal-point text directly",
      "3.5 is negative",
      "Strings cannot be converted",
    ],
    0,
    "A decimal-point string is not an integer literal. Validate inputs or explicitly choose an appropriate decimal conversion.",
    "Conversion",
  ),
  mc(
    "Which condition accepts 1 and 6 as well as the integers between?",
    ["1 < count < 6", "count == 1 and count == 6", "1 <= count <= 6"],
    2,
    "Inclusive comparisons retain both boundaries; strict comparisons exclude them.",
    "Boolean logic",
  ),
  {
    ...mc(
      "Name the built-in collection that stores distinct values, ignoring order.",
      [],
      0,
      "A set stores distinct hashable values and is suitable for deduplication.",
      "Collections",
    ),
    kind: "SHORT",
    answerKey: ["set", "a set"],
  },
  mc(
    "Fix raw = '3'; total = raw + 2 to calculate integer five.",
    ["total = int(raw) + 2", "total = raw + '2'", "total = bool(raw)"],
    0,
    "Convert validated integer text to int before numeric addition.",
    "Conversion",
  ),
  mc(
    "For a possibly zero divisor, which condition safely avoids division by zero?",
    [
      "10 / divisor > 2 and divisor != 0",
      "divisor != 0 and 10 / divisor > 2",
      "divisor == 0 and 10 / divisor > 2",
    ],
    1,
    "and evaluates left to right and skips its right operand when the left is false.",
    "Boolean logic",
  ),
  mc(
    "Which representation avoids binary floating-point rounding for whole cents?",
    [
      "An integer number of cents",
      "A rounded display string used in every calculation",
      "An arbitrary float with more printed digits",
    ],
    0,
    "For this simple receipt, integer cents preserve exact whole-cent calculations. More complex financial rules need an explicit rounding policy.",
    "Types",
  ),
];
export const javaQuiz: Question[] = [
  mc(
    "Which declaration stores integer 3?",
    ["int count = 3;", 'int count = "3";', "String count = 3;"],
    0,
    "The literal 3 has integer type and is compatible with int.",
    "Values and types",
  ),
  mc(
    "What is the value of double x = 7 / 2?",
    ["3.0", "3.5", "4.0"],
    0,
    "Integer operands cause integer division before assignment converts the result.",
    "Numeric promotion",
  ),
  mc(
    "Which expression compares String contents null-safely for role?",
    ['role == "student"', '"student".equals(role)', 'role.equals("student")'],
    1,
    "Calling equals on the known non-null literal handles a null role safely.",
    "Conditions",
  ),
  {
    ...mc(
      "Select the primitive types.",
      ["int", "String", "boolean", "double"],
      0,
      "int, boolean and double are primitives; String is a reference type.",
      "Values and types",
    ),
    kind: "MSQ",
    answerKey: [0, 2, 3],
  },
  {
    ...mc(
      "What integer is -7 / 3 in Java?",
      [],
      0,
      "Java integer division truncates toward zero, so the result is -2.",
      "Numeric promotion",
    ),
    kind: "NUMERIC",
    answerKey: { value: -2, tolerance: 0 },
  },
  {
    ...mc(
      "&& skips its right operand when its left operand is false.",
      ["True", "False"],
      0,
      "Short-circuit evaluation skips work that cannot change the false result.",
      "Conditions",
    ),
    kind: "TRUE_FALSE",
  },
  mc(
    "Which product avoids int overflow?",
    ["50000 * 50000", "50000L * 50000", "(long) (50000 * 50000)"],
    1,
    "A long operand promotes the multiplication before it occurs. Casting the overflowed result is too late.",
    "Numeric promotion",
  ),
  {
    ...mc(
      "What does System.out.println(3 < 2); print?",
      [],
      0,
      "Three is not less than two, so the boolean expression is false.",
      "Conditions",
    ),
    kind: "OUTPUT",
    answerKey: ["false"],
  },
];
