export const courseContent = [
  {
    slug: "python-foundations",
    title: "Python Foundations",
    subtitle: "Turn your first lines of code into useful, testable programs.",
    category: "Programming",
    color: "blue",
    skills: ["Python", "Problem solving"],
    lessons: [
      {
        title: "Values, variables & types",
        content:
          "A program transforms data. Python represents whole numbers with int, decimal values with float, text with str and truth values with bool.\n\nAssignment binds a name to an object. In score = 10, score is a name and 10 is an integer value. Python names do not need type declarations. Choose names that communicate intent: total_price is more useful than x.\n\n```python\nprice = 120\nquantity = 3\ntotal = price * quantity\nprint(f'Total: {total}')\n```\n\nThe result is 360. Multiplication happens before assignment. A numeric string such as '120' is not an integer: int('120') converts it, but int('hello') raises ValueError. Validate user input before using it.\n\nTry it on paper: what are the types of 3, 3.0, '3' and True? Explain why '3' + '4' produces '34', while 3 + 4 produces 7.",
      },
      {
        title: "Decisions and loops",
        content:
          "Conditional statements choose a path. An if condition is evaluated as a Boolean; elif adds another condition and else covers the remaining case. Indentation defines a block in Python.\n\n```python\nmarks = [62, 84, 47]\nfor mark in marks:\n    if mark >= 50:\n        print('Pass')\n    else:\n        print('Review')\n```\n\nThis prints Pass, Pass, Review. A for loop iterates over values. A while loop repeats while a condition remains true, so you must ensure progress toward termination.\n\nrange(3) produces 0, 1 and 2; its upper bound is excluded. Off-by-one mistakes often come from forgetting this rule.\n\nExercise: count how many numbers in [4, 7, 10, 13] are even. Start a counter at zero, inspect each number using number % 2 == 0, and increment only when the condition holds.",
      },
      {
        title: "Functions and small tests",
        content:
          "A function gives a reusable name to a computation. Parameters are inputs; return provides the result. Printing displays information but does not replace returning a value.\n\n```python\ndef average(values):\n    if not values:\n        raise ValueError('At least one value is required')\n    return sum(values) / len(values)\n\nassert average([2, 4, 6]) == 4\nassert average([5]) == 5\n```\n\nThe empty-list guard prevents division by zero and makes the contract explicit. A useful test suite includes an ordinary case, a boundary case, and invalid input.\n\nKeep functions focused. A function that reads a file, computes a total, prints a report and sends email is harder to test than four smaller functions.\n\nCheckpoint: write a function that returns the larger of two numbers. Test equal values and negative values as well as positive values.",
      },
    ],
    quiz: {
      prompt: "What does range(3) produce?",
      options: ["1, 2, 3", "0, 1, 2", "0, 1, 2, 3", "3 only"],
      correct: 1,
      explanation: "range excludes its stop value, so range(3) yields 0, 1, 2.",
    },
  },
  {
    slug: "web-foundations",
    title: "Web Development Essentials",
    subtitle: "Build accessible pages with HTML, CSS and JavaScript.",
    category: "Web Development",
    color: "cyan",
    skills: ["HTML", "CSS", "JavaScript"],
    lessons: [
      {
        title: "Structure with semantic HTML",
        content:
          "HTML communicates the structure and meaning of a document. Use one main region, descriptive headings, and elements that match the intended interaction. A button performs an action; an anchor navigates to a location.\n\n```html\n<main>\n  <h1>Study planner</h1>\n  <form>\n    <label for='task'>New task</label>\n    <input id='task' name='task' required>\n    <button type='submit'>Add task</button>\n  </form>\n</main>\n```\n\nThe label is connected to the input by its id. This improves click targets and lets assistive technology announce the field's purpose. Placeholder text is not a replacement for a visible label.\n\nUse heading levels in a meaningful hierarchy. Alt text describes an informative image; decorative images can use an empty alt value.\n\nExercise: outline a course detail page with a title, curriculum, instructor section and enrollment button.",
      },
      {
        title: "Responsive layout with CSS",
        content:
          "The box model consists of content, padding, border and margin. Set box-sizing: border-box so declared widths include padding and borders.\n\n```css\n* { box-sizing: border-box; }\n.courses {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));\n  gap: 1.5rem;\n}\n```\n\nThis grid creates as many readable columns as fit. The inner min avoids overflow on narrow screens. Flexbox is useful for arranging items along one axis, while grid handles rows and columns together.\n\nResponsive design starts with content. Avoid fixed heights around text because translated content or enlarged fonts may be clipped. Test keyboard focus and 200% zoom.\n\nExercise: create a two-column card list that becomes one column on a phone without horizontal scrolling.",
      },
      {
        title: "Events, state and safe output",
        content:
          "JavaScript responds to user actions through events. Keep state in an explicit variable and update the visible document from that state.\n\n```javascript\nlet count = 0;\nbutton.addEventListener('click', () => {\n  count += 1;\n  output.textContent = String(count);\n});\n```\n\ntextContent writes plain text. Avoid inserting untrusted strings through innerHTML because markup can introduce cross-site scripting.\n\nForm submissions should be validated on the server even when the browser also validates them. A user controls their browser and can bypass client checks.\n\nExercise: add a reset button to the counter. Explain why the counter should return to zero in both the variable and the displayed output.",
      },
    ],
    quiz: {
      prompt: "Which element should perform an action on the current page?",
      options: ["A div with a click handler", "A button", "A heading", "An image without alt text"],
      correct: 1,
      explanation: "A native button provides keyboard and accessibility behavior for actions.",
    },
  },
  {
    slug: "data-structures",
    title: "Data Structures & Algorithms",
    subtitle: "Choose the right structure. Understand the cost of every operation.",
    category: "Computer Science",
    color: "violet",
    skills: ["DSA", "Complexity", "Algorithms"],
    lessons: [
      {
        title: "Reasoning about time complexity",
        content:
          "Time complexity describes how the amount of work grows with input size n. Big O expresses an asymptotic upper bound; it does not measure exact seconds.\n\nA single loop over n items performs O(n) work. Two nested loops each visiting all n items perform O(n²) work. Consecutive loops add, giving O(n+n)=O(n), not O(n²).\n\n```javascript\nfunction contains(values, target) {\n  for (const value of values) {\n    if (value === target) return true;\n  }\n  return false;\n}\n```\n\nThe best case is O(1) when the first value matches; the worst case is O(n). Always state which case you are analyzing.\n\nExercise: compare scanning an unsorted list with binary search on a sorted array. Include the cost of sorting if the array is not already sorted.",
      },
      {
        title: "Stacks, queues and invariants",
        content:
          "A stack follows last-in, first-out. A queue follows first-in, first-out. Undo histories often use stacks; breadth-first traversal uses a queue.\n\nTo validate balanced parentheses, push opening brackets onto a stack. When a closing bracket arrives, compare it with the stack's top. A mismatch or an empty stack means the input is invalid. At the end, the stack must be empty.\n\nAn invariant is a fact preserved after each step. In this algorithm, the stack contains exactly the unmatched opening brackets in their original order.\n\nExercise: trace the stack for (()()) and (()). Then find the first failure in ())( without waiting until the end.\n\nImplementation detail matters: removing index zero from a dynamic array may shift all later entries. A queue with a moving head index avoids repeated shifting.",
      },
      {
        title: "Binary search and boundary cases",
        content:
          "Binary search repeatedly halves a sorted search interval. For a lower-bound search, maintain a half-open interval [low, high).\n\n```javascript\nfunction lowerBound(a, target) {\n  let low = 0, high = a.length;\n  while (low < high) {\n    const mid = low + Math.floor((high - low) / 2);\n    if (a[mid] < target) low = mid + 1;\n    else high = mid;\n  }\n  return low;\n}\n```\n\nThe result is the first index whose value is at least target, or a.length when no value qualifies. This formulation handles duplicates predictably.\n\nTest an empty array, a one-element array, repeated values, a target smaller than every element, and a target larger than every element.\n\nEach iteration shrinks the interval, giving O(log n) time and O(1) auxiliary space.",
      },
    ],
    quiz: {
      prompt: "Two consecutive loops each scan n items. What is their total asymptotic time?",
      options: ["O(1)", "O(log n)", "O(n)", "O(n²)"],
      correct: 2,
      explanation: "The work adds: n + n = 2n, which is O(n).",
    },
  },
  {
    slug: "machine-learning-foundations",
    title: "Machine Learning Foundations",
    subtitle: "Understand models, evaluation and the data behind predictions.",
    category: "AI & Machine Learning",
    color: "pink",
    skills: ["Machine learning", "Evaluation", "Python"],
    lessons: [
      {
        title: "Learning from examples",
        content:
          "Supervised learning maps features to a target using labeled examples. Regression predicts numeric values; classification predicts categories. Predicting a house price is regression. Predicting whether a message is spam is classification.\n\nA training set fits the model. A validation set guides design choices. A held-out test set estimates performance after choices are final. Repeatedly tuning on the test set leaks information and makes the final estimate optimistic.\n\nStart with a simple baseline. A regression baseline might always predict the training mean; a classification baseline might predict the most common class. A complex model must outperform a relevant baseline to justify its cost.\n\nExercise: list three features for estimating travel time. Identify one feature that would only be known after the trip and therefore should not be used at prediction time.",
      },
      {
        title: "Evaluation and data leakage",
        content:
          "Accuracy is the fraction of predictions that are correct. It can mislead when classes are imbalanced. If only 1% of transactions are fraudulent, predicting 'not fraud' every time achieves 99% accuracy while detecting no fraud.\n\nPrecision measures how many predicted positives are truly positive. Recall measures how many actual positives were detected. Choose metrics based on the cost of mistakes.\n\nFit preprocessing only on training data. For example, computing a feature's mean across the entire dataset before splitting lets test information influence training.\n\nFor time-dependent data, use chronological splits to better represent future prediction. Random splits can accidentally expose future patterns.\n\nExercise: calculate precision and recall when a classifier flags 20 items, 15 are correct, and there are 30 actual positives. Precision is 75%; recall is 50%.",
      },
      {
        title: "Overfitting and responsible iteration",
        content:
          "An overfit model captures noise in the training examples and performs poorly on unseen data. A large gap between training and validation performance is a warning sign.\n\nUseful responses include collecting better data, simplifying the model, applying regularization and testing more representative splits. More training is not always a solution.\n\nRecord your dataset version, split method, metric and model settings for each experiment. Change one meaningful factor at a time so you can understand the result.\n\nModel quality also includes limitations: missing populations, drift, privacy risks and inappropriate uses. Document these alongside the headline metric.\n\nExercise: design an experiment log with columns for hypothesis, data version, validation score and next action.",
      },
    ],
    quiz: {
      prompt: "Where should you fit a normalization transform?",
      options: [
        "All data before splitting",
        "Only training data",
        "Only test data",
        "Whichever set is largest",
      ],
      correct: 1,
      explanation:
        "Fit preprocessing on training data, then apply the learned transform to validation and test sets.",
    },
  },
  {
    slug: "sql-data-foundations",
    title: "SQL & Data Foundations",
    subtitle: "Ask better questions of data with relational thinking.",
    category: "Data Science",
    color: "green",
    skills: ["SQL", "PostgreSQL", "Data modeling"],
    lessons: [
      {
        title: "Tables, keys and constraints",
        content:
          "A relational table stores rows with a consistent set of columns. A primary key uniquely identifies each row. A foreign key references a key in another table and enforces a relationship.\n\nFor a learning platform, separate students, courses and enrollments. Enrollment connects a student to a course. A unique constraint on (student_id, course_id) prevents duplicate enrollment.\n\n```sql\nSELECT name, email\nFROM students\nWHERE active = true\nORDER BY name;\n```\n\nSQL uses three-valued logic around NULL. Use IS NULL rather than = NULL. A missing value is different from an empty string or zero.\n\nExercise: sketch the keys needed for students, courses and enrollments, including the two foreign keys in enrollments.",
      },
      {
        title: "Joins and aggregates",
        content:
          "An inner join returns matching rows. A left join preserves every row from the left table and fills missing right-hand values with NULL.\n\n```sql\nSELECT c.title, COUNT(e.id) AS enrollments\nFROM courses c\nLEFT JOIN enrollments e ON e.course_id = c.id\nGROUP BY c.id, c.title;\n```\n\nCOUNT(e.id) counts non-null enrollment ids, so a course with no enrollments gets zero. COUNT(*) would count the preserved left-join row and produce one.\n\nWHERE filters rows before grouping. HAVING filters groups after aggregation.\n\nExercise: extend the query to return only courses with at least five enrollments. Use HAVING COUNT(e.id) >= 5.",
      },
      {
        title: "Transactions and reliable writes",
        content:
          "A transaction groups operations into a single unit. If one fails, the changes can be rolled back. Completing a lesson may need to save progress, grant XP and issue a certificate together.\n\nAtomicity means all-or-nothing. Consistency preserves constraints. Isolation controls concurrent interference. Durability means committed changes survive failures according to the database's guarantees.\n\n```sql\nBEGIN;\nUPDATE accounts SET balance = balance - 10 WHERE id = 1;\nUPDATE accounts SET balance = balance + 10 WHERE id = 2;\nCOMMIT;\n```\n\nConstraints remain essential: a transaction alone does not prevent every invalid state. Concurrent workflows may also need row locks, unique constraints or serializable isolation with retries.\n\nExercise: explain why awarding XP outside the lesson-completion transaction could produce inconsistent progress after a failure.",
      },
    ],
    quiz: {
      prompt: "Which constraint prevents duplicate course enrollment?",
      options: [
        "A default timestamp",
        "A unique student-course pair",
        "An index on name only",
        "A nullable course id",
      ],
      correct: 1,
      explanation:
        "A composite unique constraint enforces at most one enrollment for each student-course pair.",
    },
  },
  {
    slug: "cloud-devops",
    title: "Cloud & DevOps Essentials",
    subtitle: "Ship reproducible software and understand how it runs.",
    category: "Cloud & DevOps",
    color: "orange",
    skills: ["Git", "Docker", "CI/CD"],
    lessons: [
      {
        title: "Version control as a shared history",
        content:
          "Git stores snapshots of a project. A commit should represent a coherent change and explain why it exists. Branches let work proceed independently before review and integration.\n\nA normal workflow is to inspect the working tree, make a focused change, run checks, review the diff and commit. Never commit secrets or generated dependency folders.\n\nA merge combines histories. A rebase replays commits on another base and rewrites commit identifiers; use care on branches others share.\n\nExercise: write a commit message for a fix that prevents duplicate XP awards. Explain the behavior change instead of saying 'fix bug'.",
      },
      {
        title: "Containers and configuration",
        content:
          "A container packages an application and its runtime dependencies. The image is the build artifact; a container is a running instance. Containers share a host kernel and are not equivalent to complete virtual machines.\n\nKeep configuration separate from the image. Read environment variables at runtime and store secrets in the deployment platform's secret manager. Do not bake database passwords into image layers.\n\nUse a small runtime image, a non-root user, pinned dependencies and a health endpoint. Persist important data outside the container's writable layer.\n\nExercise: classify uploaded files, compiled application code, logs and database records as immutable build artifacts or runtime data.",
      },
      {
        title: "Continuous integration and safe releases",
        content:
          "Continuous integration runs repeatable checks for every proposed change. A useful pipeline installs locked dependencies, validates types, runs tests and builds the application.\n\nDeployments should be observable and reversible. Separate database migrations from application startup so concurrent instances do not all try to modify the schema.\n\nUse backward-compatible migrations where possible: add a new nullable column, deploy code that uses it, backfill existing rows, and only later enforce a stronger constraint.\n\nExercise: describe how you would detect a failed release using error rates and health checks, and how you would restore the previous application version.",
      },
    ],
    quiz: {
      prompt: "Where should production database credentials be stored?",
      options: [
        "In a committed .env file",
        "In the image source",
        "In a deployment secret manager",
        "In browser JavaScript",
      ],
      correct: 2,
      explanation:
        "Use runtime secret management and keep credentials out of source control and client bundles.",
    },
  },
  {
    slug: "web-security",
    title: "Web Security Foundations",
    subtitle: "Build a practical threat model for everyday web applications.",
    category: "Cybersecurity",
    color: "red",
    skills: ["Security", "Authentication", "OWASP"],
    lessons: [
      {
        title: "Trust boundaries",
        content:
          "A trust boundary separates components with different levels of control. Browser input is controlled by the user, so server-side validation and authorization are essential. Hiding an admin button is not access control.\n\nAuthentication answers who the user is. Authorization answers whether that user may perform a particular action on a particular resource. Check both ownership and role on the server.\n\nExercise: a student changes a request's userId to another student's id. Describe how deriving identity from the server session prevents this attack.",
      },
      {
        title: "Injection and safe rendering",
        content:
          "SQL injection occurs when untrusted input becomes executable query syntax. Parameterized queries keep data separate from the query structure. ORMs help, but unsafe raw-query construction can still introduce flaws.\n\nCross-site scripting occurs when untrusted content executes in another user's browser. Render plain text by default. If rich HTML is required, sanitize it with a maintained allowlist-based library.\n\nDo not trust a filename or Content-Type header as proof that an upload is safe. Validate size, allowed types and storage permissions.\n\nExercise: explain why escaping SQL input and escaping HTML output are different operations.",
      },
      {
        title: "Sessions and least privilege",
        content:
          "A session token is a credential. Store browser session cookies with HttpOnly, Secure in production, and an appropriate SameSite policy. Rotate or revoke sessions after sensitive account changes.\n\nUse least privilege for database users, storage credentials and administrator roles. Log important administrative actions without logging passwords or access tokens.\n\nRate limiting reduces automated abuse but does not replace authorization. State-changing endpoints should validate their request origin or use another robust CSRF defense.\n\nExercise: list which events should appear in an audit log for a question-bank editor.",
      },
    ],
    quiz: {
      prompt: "What must protect an admin mutation?",
      options: [
        "A hidden navigation link",
        "Server-side authorization",
        "A special button color",
        "A client-side role variable",
      ],
      correct: 1,
      explanation: "Only server-side authorization can enforce access when clients are untrusted.",
    },
  },
  {
    slug: "gate-operating-systems",
    title: "GATE CS: Operating Systems",
    subtitle: "Connect core OS concepts to deliberate exam practice.",
    category: "GATE Preparation",
    color: "violet",
    skills: ["GATE CS", "Operating systems", "Scheduling"],
    lessons: [
      {
        title: "Processes and scheduling",
        content:
          "A process is a program in execution with its own execution state and address space. Threads within a process share resources but maintain separate execution contexts.\n\nFor scheduling questions, distinguish arrival time, burst time, completion time, turnaround time and waiting time. Turnaround = completion − arrival. Waiting = turnaround − CPU burst for a simple single-burst model.\n\nFor FCFS with all arrivals at time zero and burst times 4, 2, 3, completion times are 4, 6, 9. Waiting times are 0, 4, 6, so average waiting time is 10/3.\n\nDraw a timeline before calculating averages. State assumptions about preemption and tie-breaking.\n\nExercise: repeat the example using non-preemptive shortest-job-first scheduling.",
      },
      {
        title: "Deadlocks and synchronization",
        content:
          "A deadlock requires mutual exclusion, hold-and-wait, no preemption and circular wait. Breaking any necessary condition prevents that form of deadlock.\n\nA race condition occurs when the result depends on an uncontrolled interleaving of operations. A mutex protects a critical section; a semaphore maintains a count for synchronization or resource management.\n\nA resource-allocation graph cycle implies deadlock when each resource type has a single instance. With multiple instances, a cycle is necessary but may not be sufficient.\n\nExercise: two threads each hold one lock and wait for the other. Show the circular wait, then prevent it by imposing a consistent lock acquisition order.",
      },
      {
        title: "Paging and address translation",
        content:
          "Paging divides virtual memory into fixed-size pages and physical memory into frames of the same size. An address consists of a page number and an offset.\n\nIf the page size is 4 KiB = 2^12 bytes, the offset needs 12 bits. A 32-bit byte-addressed virtual address therefore uses 20 bits for its page number in a simple single-level scheme.\n\nThe page table maps virtual pages to physical frames. A TLB caches recent translations. A TLB miss is not necessarily a page fault: the mapping may already exist in the page table and the page may be resident.\n\nExercise: for an 8 KiB page size, calculate the offset bits and explain which address bits remain unchanged by translation.",
      },
    ],
    quiz: {
      prompt: "How many offset bits are needed for a 4 KiB page?",
      options: ["10", "12", "16", "20"],
      correct: 1,
      explanation: "4 KiB is 4096 bytes = 2^12, so the offset needs 12 bits.",
    },
  },
];
export const subjects = [
  ["General Aptitude", "Quantitative Aptitude", "Verbal Reasoning"],
  ["Engineering Mathematics", "Probability", "Linear Algebra", "Discrete Mathematics"],
  ["Digital Logic", "Boolean Algebra", "Combinational Circuits"],
  ["Computer Organization", "Cache Memory", "Pipelining"],
  ["Programming & Data Structures", "Stacks and Queues", "Trees"],
  ["Algorithms", "Complexity", "Graph Algorithms"],
  ["Theory of Computation", "Regular Languages", "Context-Free Languages"],
  ["Compiler Design", "Lexical Analysis", "Parsing"],
  ["Operating Systems", "CPU Scheduling", "Deadlocks", "Paging"],
  ["Databases", "Relational Algebra", "Normalization", "Transactions"],
  ["Computer Networks", "IP Addressing", "Transport Layer"],
];
export const practiceQuestions = [
  {
    topic: "CPU Scheduling",
    type: "NAT",
    text: "Three processes arrive at time 0 with CPU bursts of 4, 2 and 3 ms. Under FCFS in that order, what is the average waiting time in ms?",
    numericAnswer: 10 / 3,
    numericTolerance: 0.01,
    explanation: "Waiting times are 0, 4 and 6 ms. The average is (0 + 4 + 6) / 3 = 3.333… ms.",
    marks: 2,
  },
  {
    topic: "Deadlocks",
    type: "MSQ",
    text: "Which of the following are necessary conditions for a deadlock? Select all that apply.",
    options: [
      "Mutual exclusion",
      "Circular wait",
      "Preemption of all held resources",
      "Hold and wait",
    ],
    correctOptions: [0, 1, 3],
    explanation:
      "Mutual exclusion, hold and wait, no preemption, and circular wait are the four necessary conditions. Preemption is the opposite of the required no-preemption condition.",
    marks: 2,
  },
  {
    topic: "Paging",
    type: "MCQ",
    text: "A byte-addressed system has 32-bit virtual addresses and 4 KiB pages. How many bits form the page offset?",
    options: ["10", "12", "20", "32"],
    correctOptions: [1],
    explanation:
      "4 KiB = 4096 bytes = 2^12 bytes. The lower 12 address bits identify a byte within the page.",
    marks: 1,
  },
  {
    topic: "Complexity",
    type: "MCQ",
    text: "A loop runs n times and performs binary search on a sorted array of n elements during each iteration. What is the worst-case time complexity?",
    options: ["O(log n)", "O(n)", "O(n log n)", "O(n²)"],
    correctOptions: [2],
    explanation:
      "Each binary search takes O(log n) comparisons. Repeating it n times gives O(n log n).",
    marks: 1,
  },
  {
    topic: "Stacks and Queues",
    type: "MCQ",
    text: "Which data structure is naturally used by breadth-first search to process the frontier?",
    options: ["Stack", "Queue", "Binary search tree", "Priority stack"],
    correctOptions: [1],
    explanation:
      "Breadth-first search uses a FIFO queue so vertices discovered earlier are expanded before vertices in later layers.",
    marks: 1,
  },
  {
    topic: "Probability",
    type: "NAT",
    text: "Two independent fair coins are tossed. What is the probability that exactly one shows heads? Enter a decimal.",
    numericAnswer: 0.5,
    numericTolerance: 0,
    explanation:
      "The equally likely outcomes are HH, HT, TH and TT. Exactly one head occurs in HT and TH: 2/4 = 0.5.",
    marks: 1,
  },
  {
    topic: "Boolean Algebra",
    type: "MCQ",
    text: "Which expression is equivalent to NOT(A AND B) according to De Morgan's law?",
    options: ["NOT A AND NOT B", "NOT A OR NOT B", "A OR B", "A XOR B"],
    correctOptions: [1],
    explanation:
      "De Morgan's law distributes negation over conjunction and swaps AND for OR: ¬(A ∧ B) = ¬A ∨ ¬B.",
    marks: 1,
  },
  {
    topic: "Cache Memory",
    type: "NAT",
    text: "A direct-mapped cache has 64 lines and a block size of 16 bytes. How many index bits are needed to select a cache line?",
    numericAnswer: 6,
    numericTolerance: 0,
    explanation:
      "There are 64 = 2^6 lines, so 6 index bits select one line. The block offset separately requires 4 bits.",
    marks: 1,
  },
  {
    topic: "Regular Languages",
    type: "MSQ",
    text: "Which operations preserve regularity when applied to regular languages?",
    options: ["Union", "Intersection", "Complement", "Concatenation"],
    correctOptions: [0, 1, 2, 3],
    explanation:
      "Regular languages are closed under all four listed operations. Product automata support union and intersection; complete deterministic automata support complement.",
    marks: 2,
  },
  {
    topic: "Lexical Analysis",
    type: "MCQ",
    text: "Which compiler phase normally groups input characters into tokens?",
    options: ["Code generation", "Lexical analysis", "Register allocation", "Linking"],
    correctOptions: [1],
    explanation:
      "The lexical analyzer recognizes tokens such as identifiers, keywords and operators from the source character stream.",
    marks: 1,
  },
  {
    topic: "Normalization",
    type: "MCQ",
    text: "A relation is in BCNF when, for every nontrivial functional dependency X → Y, which condition holds?",
    options: [
      "Y is a candidate key",
      "X is a superkey",
      "X is a single attribute",
      "Y is not prime",
    ],
    correctOptions: [1],
    explanation:
      "BCNF requires every determinant of a nontrivial functional dependency to be a superkey.",
    marks: 2,
  },
  {
    topic: "Transactions",
    type: "MSQ",
    text: "Which statements describe transaction properties?",
    options: [
      "Atomicity means all or none of a transaction's writes commit",
      "Durability concerns preservation of committed data",
      "Isolation means every transaction must run on separate hardware",
      "Consistency concerns preserving database constraints",
    ],
    correctOptions: [0, 1, 3],
    explanation:
      "Atomicity, consistency and durability are correctly described. Isolation concerns concurrent execution effects, not separate physical hardware.",
    marks: 2,
  },
  {
    topic: "IP Addressing",
    type: "NAT",
    text: "How many total IPv4 addresses are represented by a /26 prefix? Count all addresses, including network and broadcast addresses.",
    numericAnswer: 64,
    numericTolerance: 0,
    explanation:
      "IPv4 has 32 bits. A /26 prefix leaves 6 host bits, so the block contains 2^6 = 64 total addresses.",
    marks: 1,
  },
  {
    topic: "Transport Layer",
    type: "MCQ",
    text: "Which protocol provides an ordered byte stream with retransmission of lost data?",
    options: ["UDP", "IP", "TCP", "ARP"],
    correctOptions: [2],
    explanation:
      "TCP provides reliable, ordered byte-stream transport. UDP does not provide these guarantees; IP and ARP serve different layers.",
    marks: 1,
  },
  {
    topic: "Quantitative Aptitude",
    type: "NAT",
    text: "A price increases by 20% and then decreases by 20%. What percentage of the original price remains?",
    numericAnswer: 96,
    numericTolerance: 0,
    explanation:
      "Starting with 100, the increase gives 120. Reducing 120 by 20% gives 96, which is 96% of the original.",
    marks: 1,
  },
  {
    topic: "Trees",
    type: "NAT",
    text: "A nonempty tree has 15 vertices. How many edges does it have?",
    numericAnswer: 14,
    numericTolerance: 0,
    explanation: "Every finite tree with n vertices has n − 1 edges. Here 15 − 1 = 14.",
    marks: 1,
  },
  {
    topic: "Graph Algorithms",
    type: "MCQ",
    text: "Which requirement makes Dijkstra's shortest-path algorithm applicable to a weighted graph?",
    options: [
      "All edge weights are nonnegative",
      "The graph is complete",
      "All vertices have equal degree",
      "The graph has no cycles",
    ],
    correctOptions: [0],
    explanation:
      "Dijkstra's greedy finalization relies on nonnegative edge weights. Negative edges can invalidate a previously finalized distance.",
    marks: 2,
  },
  {
    topic: "Linear Algebra",
    type: "NAT",
    text: "What is the determinant of the 2 × 2 matrix with first row [2, 1] and second row [3, 4]?",
    numericAnswer: 5,
    numericTolerance: 0,
    explanation: "For [[a,b],[c,d]], det = ad − bc. Here 2×4 − 1×3 = 5.",
    marks: 1,
  },
];
