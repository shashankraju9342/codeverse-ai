// Authored demonstration content, never represented as official past papers.
// Each topic has one MCQ, one MSQ and one NAT, including signed/zero/decimal values.
type TopicDemo = {
  topic: string;
  mcq: [string, string[], number, string];
  msq: [string, string[], number[], string];
  nat: [string, number, number, string];
};
const topics: TopicDemo[] = [
  {
    topic: "Quantitative Aptitude",
    mcq: [
      "A value grows from 80 to 100. What is the percentage increase?",
      ["20%", "25%", "80%", "125%"],
      1,
      "The increase is 20 on a base of 80: 20/80 × 100 = 25%.",
    ],
    msq: [
      "Which values are equal to 0.25?",
      ["1/4", "25%", "1/5", "2/8"],
      [0, 1, 3],
      "A quarter, 25 percent and two eighths all equal 0.25.",
    ],
    nat: [
      "A vehicle covers 150 km in 2.5 hours. What is its average speed in km/h?",
      60,
      0,
      "Average speed = 150 / 2.5 = 60 km/h.",
    ],
  },
  {
    topic: "Verbal Reasoning",
    mcq: [
      "All compilers are programs. Some programs are tools. Which conclusion necessarily follows?",
      [
        "All compilers are tools",
        "All tools are compilers",
        "Every compiler is a program",
        "No compiler is a tool",
      ],
      2,
      "Only the stated inclusion of compilers within programs is guaranteed.",
    ],
    msq: [
      "Given 'All A are B' and 'No B are C', which statements must hold?",
      ["No A are C", "All A are B", "Some C are A", "No C are B"],
      [0, 1, 3],
      "A is contained in B and B is disjoint from C. Disjointness is symmetric.",
    ],
    nat: [
      "Exactly 12 people read magazine A, 9 read B, and 4 read both. How many read at least one?",
      17,
      0,
      "Inclusion-exclusion gives 12 + 9 − 4 = 17.",
    ],
  },
  {
    topic: "Probability",
    mcq: [
      "A fair six-sided die is rolled once. What is the probability of an even result?",
      ["1/6", "1/3", "1/2", "2/3"],
      2,
      "Three of six equally likely outcomes are even.",
    ],
    msq: [
      "Which statements hold for independent events A and B?",
      [
        "P(A∩B)=P(A)P(B)",
        "If P(B)>0, P(A|B)=P(A)",
        "A and B must be disjoint",
        "Their complements are independent",
      ],
      [0, 1, 3],
      "Independence gives the product rule and is preserved under complements. Disjointness is a different property.",
    ],
    nat: [
      "Two independent fair coins are tossed. What is the probability of exactly one head?",
      0.5,
      0.001,
      "HT and TH are two of the four equally likely outcomes.",
    ],
  },
  {
    topic: "Linear Algebra",
    mcq: [
      "Which matrix is singular?",
      ["[[1,0],[0,1]]", "[[1,2],[2,4]]", "[[2,0],[0,3]]", "[[0,1],[1,0]]"],
      1,
      "Its second row is twice the first; its determinant is 1×4 − 2×2 = 0.",
    ],
    msq: [
      "Which statements about a square invertible matrix A are true?",
      [
        "Its determinant is nonzero",
        "Its columns are linearly independent",
        "Zero is an eigenvalue",
        "Ax=b has a unique solution for every b",
      ],
      [0, 1, 3],
      "Invertibility is equivalent to a nonzero determinant, independent columns and a unique solution for every right-hand side.",
    ],
    nat: ["Compute the determinant of [[1,2],[3,4]].", -2, 0, "The determinant is 1×4 − 2×3 = −2."],
  },
  {
    topic: "Discrete Mathematics",
    mcq: [
      "A simple undirected complete graph on 5 vertices has how many edges?",
      ["5", "10", "20", "25"],
      1,
      "There is one edge per unordered pair: 5×4/2 = 10.",
    ],
    msq: [
      "Which relations on the integers are equivalence relations?",
      ["Equality", "Congruence modulo 3", "Strictly less than", "Having the same parity"],
      [0, 1, 3],
      "Equality, modular congruence and equal parity are reflexive, symmetric and transitive. Strict order is not reflexive or symmetric.",
    ],
    nat: [
      "How many subsets, including the empty set, does a set of 5 elements have?",
      32,
      0,
      "Each element is either included or excluded, giving 2^5 = 32 subsets.",
    ],
  },
  {
    topic: "Boolean Algebra",
    mcq: [
      "What does the Boolean expression A + A·B simplify to?",
      ["A", "B", "A·B", "1"],
      0,
      "By the absorption law A + AB = A.",
    ],
    msq: [
      "Which Boolean identities are valid? (+ means OR, · means AND.)",
      ["A+A=A", "A·1=A", "A+0=0", "A·0=0"],
      [0, 1, 3],
      "Idempotence gives A+A=A, one is the AND identity, and zero annihilates AND. A+0=A.",
    ],
    nat: [
      "For Boolean A=0 and B=1, evaluate A·B (AND). Enter 0 or 1.",
      0,
      0,
      "AND is one only when both operands are one.",
    ],
  },
  {
    topic: "Combinational Circuits",
    mcq: [
      "How many select inputs are needed for an 8-to-1 multiplexer?",
      ["2", "3", "4", "8"],
      1,
      "Three select bits encode 2^3 = 8 choices.",
    ],
    msq: [
      "Which are combinational circuits?",
      ["Half adder", "Decoder", "D flip-flop", "Multiplexer"],
      [0, 1, 3],
      "Adders, decoders and multiplexers depend only on current inputs. A flip-flop stores state.",
    ],
    nat: [
      "A full adder has inputs A=1, B=1, Cin=1. What is its sum output bit?",
      1,
      0,
      "The total is binary 11; the sum bit is 1 and carry is 1.",
    ],
  },
  {
    topic: "Cache Memory",
    mcq: [
      "Which miss occurs on the first access to a block never seen before?",
      ["Conflict miss", "Compulsory miss", "Capacity miss only", "No miss"],
      1,
      "A first-reference miss is a compulsory or cold miss.",
    ],
    msq: [
      "Which statements about caches are true?",
      [
        "Temporal locality favors recently used data",
        "Spatial locality favors nearby addresses",
        "A direct-mapped cache allows any line for each block",
        "A cache hit avoids fetching the block from the next level",
      ],
      [0, 1, 3],
      "Locality motivates caching. Direct mapping assigns each memory block to exactly one cache line.",
    ],
    nat: [
      "A 32 KiB direct-mapped cache has 64-byte blocks. How many cache lines does it contain?",
      512,
      0,
      "32×1024 / 64 = 512 lines.",
    ],
  },
  {
    topic: "Pipelining",
    mcq: [
      "An instruction needs a result that the preceding instruction has not produced. What hazard is this?",
      ["Control", "Data", "Compulsory", "Capacity"],
      1,
      "A read-after-write dependency creates a data hazard.",
    ],
    msq: [
      "Which can introduce pipeline stalls?",
      [
        "Unresolved data dependencies",
        "A branch whose outcome is not yet known",
        "Two stages competing for one resource",
        "Renaming every variable in the source code",
      ],
      [0, 1, 2],
      "Data, control and structural hazards can each cause stalls. Cosmetic source renaming does not remove hardware hazards.",
    ],
    nat: [
      "An ideal 5-stage pipeline executes 10 instructions with no stalls. How many cycles elapse from the first fetch to the last completion?",
      14,
      0,
      "Pipeline fill and execution require k+n−1 = 5+10−1 = 14 cycles.",
    ],
  },
  {
    topic: "Stacks and Queues",
    mcq: [
      "Which data structure uses first-in, first-out removal?",
      ["Stack", "Queue", "Binary search tree", "Set"],
      1,
      "A queue removes the oldest enqueued item first.",
    ],
    msq: [
      "Which tasks naturally use a stack?",
      [
        "Tracking nested function calls",
        "Matching balanced parentheses",
        "Undoing the most recent edit",
        "Serving requests strictly in arrival order",
      ],
      [0, 1, 2],
      "Calls, nested parentheses and undo history use last-in, first-out order. Arrival order is a queue use case.",
    ],
    nat: [
      "Push 2, push 5, pop, push 7, pop on an initially empty stack. What value remains at the top?",
      2,
      0,
      "Both 5 and 7 are popped. The initial 2 remains.",
    ],
  },
  {
    topic: "Trees",
    mcq: [
      "A binary search tree has distinct keys. Which traversal yields them in sorted order?",
      ["Preorder", "Postorder", "Inorder", "Level order"],
      2,
      "Inorder visits the smaller left subtree, root, and larger right subtree.",
    ],
    msq: [
      "Which properties hold for every finite nonempty undirected tree?",
      [
        "It is connected",
        "It is acyclic",
        "It has the same number of edges as vertices",
        "There is exactly one simple path between any two vertices",
      ],
      [0, 1, 3],
      "A tree is connected and acyclic, has n−1 edges, and has unique simple paths.",
    ],
    nat: [
      "A full binary tree has 8 leaves. How many internal vertices does it have?",
      7,
      0,
      "In a full binary tree each internal vertex has two children, giving leaves = internal vertices + 1.",
    ],
  },
  {
    topic: "Complexity",
    mcq: [
      "For n a power of 2, T(n)=2T(n/2)+n and T(1)=1. What is the asymptotic order?",
      ["Θ(log n)", "Θ(n)", "Θ(n log n)", "Θ(n²)"],
      2,
      "Each of log n recursion levels performs Θ(n) work.",
    ],
    msq: [
      "Which functions are O(n²) for positive integer n?",
      ["n", "n log₂ n", "n²", "n³"],
      [0, 1, 2],
      "Linear, n log n and quadratic growth are bounded by a constant multiple of n² eventually; cubic growth is not.",
    ],
    nat: [
      "Starting at i=1, repeatedly double i while i<32. How many doublings occur?",
      5,
      0,
      "The values after doubling are 2,4,8,16,32: five iterations.",
    ],
  },
  {
    topic: "Graph Algorithms",
    mcq: [
      "Which traversal finds shortest path lengths in an unweighted graph?",
      ["DFS in general", "BFS", "Inorder traversal", "Random walk"],
      1,
      "BFS explores vertices in nondecreasing number of edges from the source.",
    ],
    msq: [
      "Which statements about graph algorithms are true?",
      [
        "BFS can use a queue",
        "DFS can use a stack",
        "Dijkstra is guaranteed correct with arbitrary negative edges",
        "Topological ordering requires a directed acyclic graph",
      ],
      [0, 1, 3],
      "BFS, DFS and topological sorting have the stated properties. Negative edges invalidate Dijkstra's guarantee.",
    ],
    nat: [
      "An undirected graph has degrees 2,2,3,3. How many edges does it have?",
      5,
      0,
      "The degree sum is 10 and equals twice the number of edges.",
    ],
  },
  {
    topic: "Regular Languages",
    mcq: [
      "Which machine recognizes exactly the regular languages?",
      [
        "Finite automaton",
        "Unrestricted Turing machine only",
        "Pushdown automaton with two stacks only",
        "Linear bounded automaton only",
      ],
      0,
      "DFA and NFA recognize exactly regular languages.",
    ],
    msq: [
      "Regular languages are closed under which operations?",
      ["Union", "Complement", "Intersection", "Concatenation"],
      [0, 1, 2, 3],
      "Regular languages are closed under all four listed operations.",
    ],
    nat: [
      "Over alphabet {0,1}, what is the minimum number of DFA states to recognize strings with an even number of 1s, including the empty string?",
      2,
      0,
      "Two states track even and odd parity; the even state is accepting.",
    ],
  },
  {
    topic: "Context-Free Languages",
    mcq: [
      "Which language is context-free but not regular?",
      ["{aⁿbⁿ : n≥0}", "All binary strings", "Strings ending in 01", "Finite language {a,b}"],
      0,
      "Matching counts of a and b requires unbounded memory but can be recognized with one stack.",
    ],
    msq: [
      "Context-free languages are closed under which operations?",
      ["Union", "Concatenation", "Kleene star", "Arbitrary intersection"],
      [0, 1, 2],
      "CFLs are closed under union, concatenation and star, but not general intersection.",
    ],
    nat: [
      "Using grammar S→aSb | ε, how many uses of S→aSb are required to derive aaabbb?",
      3,
      0,
      "Each recursive production contributes one a and one b; three uses followed by ε produce aaabbb.",
    ],
  },
  {
    topic: "Lexical Analysis",
    mcq: [
      "Which compiler phase groups characters into tokens?",
      ["Lexical analysis", "Register allocation", "Code scheduling", "Linking"],
      0,
      "The lexical analyzer recognizes lexemes and emits token categories.",
    ],
    msq: [
      "Which can be token categories in a programming language?",
      ["Identifier", "Integer literal", "Keyword", "Entire abstract syntax tree"],
      [0, 1, 2],
      "Identifiers, literals and keywords are lexical categories. The AST represents parsed program structure.",
    ],
    nat: [
      "Ignoring whitespace, how many tokens are in 'x = x + 1 ;' when each identifier, operator, integer and semicolon is one token?",
      6,
      0,
      "The tokens are x, =, x, +, 1, and ;.",
    ],
  },
  {
    topic: "Parsing",
    mcq: [
      "Which representation is normally produced by syntax analysis?",
      ["Parse tree or AST", "CPU microcode", "Cache tag array", "Page table"],
      0,
      "Parsing organizes tokens according to grammar into a syntax tree.",
    ],
    msq: [
      "Which statements about parsing are true?",
      [
        "LL parsing is top-down",
        "LR parsing is bottom-up",
        "Every context-free grammar is unambiguous",
        "Left recursion is problematic for naive recursive descent",
      ],
      [0, 1, 3],
      "LL and LR describe top-down and bottom-up methods. Ambiguous grammars exist, and left recursion can cause recursive descent to loop.",
    ],
    nat: [
      "In grammar E→E+T | T and T→id, how many plus-sign terminals appear in the string id+id+id?",
      2,
      0,
      "The expression has two addition operators joining three operands.",
    ],
  },
  {
    topic: "CPU Scheduling",
    mcq: [
      "With all jobs available at time zero and known bursts, which nonpreemptive policy minimizes average waiting time?",
      ["Longest job first", "Shortest job first", "Random order always", "FCFS always"],
      1,
      "An exchange argument shows shorter jobs first minimize total waiting time under these assumptions.",
    ],
    msq: [
      "For a single CPU burst with no I/O, which equations are valid?",
      [
        "Turnaround = completion − arrival",
        "Waiting = turnaround − burst",
        "Response = first start − arrival",
        "Waiting = completion + burst",
      ],
      [0, 1, 2],
      "Turnaround measures total elapsed time, waiting removes execution time, and response measures delay to first service.",
    ],
    nat: [
      "Two jobs arrive at time zero with bursts 2 ms and 6 ms. FCFS runs the 2 ms job first. What is average waiting time in ms?",
      1,
      0,
      "Waiting times are 0 and 2, with average 1 ms.",
    ],
  },
  {
    topic: "Deadlocks",
    mcq: [
      "Which policy breaks circular wait?",
      [
        "Acquire locks in one global order",
        "Acquire locks in random orders",
        "Hold all locks forever",
        "Disable every timeout",
      ],
      0,
      "A strict global acquisition order prevents cycles in the wait relation.",
    ],
    msq: [
      "Which are Coffman conditions for deadlock?",
      ["Mutual exclusion", "Hold and wait", "No preemption", "Circular wait"],
      [0, 1, 2, 3],
      "All four named conditions are necessary for resource deadlock in the standard model.",
    ],
    nat: [
      "Two processes each hold one single-instance resource and wait for the other process's resource. How many processes are deadlocked?",
      2,
      0,
      "Both processes wait in a cycle and neither can release its held resource by completing.",
    ],
  },
  {
    topic: "Paging",
    mcq: [
      "In byte-addressed memory with 8 KiB pages, how many page-offset bits are required?",
      ["10", "12", "13", "16"],
      2,
      "8 KiB = 8192 bytes = 2^13, so the offset has 13 bits.",
    ],
    msq: [
      "Which paging statements are correct?",
      [
        "Virtual pages and physical frames have equal sizes",
        "A TLB caches address translations",
        "Every TLB miss is necessarily a page fault",
        "Paging can cause internal fragmentation",
      ],
      [0, 1, 3],
      "A TLB miss may be resolved by a resident page table mapping. A partially used last page can waste space.",
    ],
    nat: [
      "A process has a 16 KiB address space and 4 KiB pages. How many virtual pages does it have?",
      4,
      0,
      "16 / 4 = 4 equal-size virtual pages.",
    ],
  },
  {
    topic: "Relational Algebra",
    mcq: [
      "Which relational algebra operation chooses rows satisfying a predicate?",
      ["Projection", "Selection", "Cartesian product", "Rename"],
      1,
      "Selection filters tuples. Projection chooses attributes.",
    ],
    msq: [
      "Which are classical relational algebra operations?",
      ["Selection", "Projection", "Union", "Sending an email"],
      [0, 1, 2],
      "Selection, projection and union operate on relations. Sending email is not a relational operation.",
    ],
    nat: [
      "Relations R and S contain 3 and 4 tuples. How many tuples are in their Cartesian product?",
      12,
      0,
      "Each tuple of R pairs with every tuple of S: 3×4 = 12.",
    ],
  },
  {
    topic: "Normalization",
    mcq: [
      "In BCNF, the determinant of each nontrivial functional dependency must be what?",
      ["A superkey", "A nullable attribute", "A foreign key only", "A nonkey attribute"],
      0,
      "BCNF requires every nontrivial dependency X→Y to have X as a superkey.",
    ],
    msq: [
      "Which statements about functional dependencies hold?",
      ["X→Y and Y→Z imply X→Z", "X→Y implies XZ→YZ", "Y⊆X implies X→Y", "X→Y always implies Y→X"],
      [0, 1, 2],
      "These are transitivity, augmentation and reflexivity. A functional dependency need not be symmetric.",
    ],
    nat: [
      "For relation R(A,B,C) with dependencies A→B and B→C, how many attributes are in A's closure?",
      3,
      0,
      "A determines B, then C by transitivity, so A+ is {A,B,C}.",
    ],
  },
  {
    topic: "Transactions",
    mcq: [
      "Which ACID property requires an operation to commit entirely or have no effect?",
      ["Atomicity", "Durability", "Isolation", "Availability"],
      0,
      "Atomicity means all-or-nothing transaction effects.",
    ],
    msq: [
      "Which are ACID properties?",
      ["Atomicity", "Consistency", "Isolation", "Durability"],
      [0, 1, 2, 3],
      "ACID abbreviates atomicity, consistency, isolation and durability.",
    ],
    nat: [
      "A serial schedule executes three distinct transactions exactly once each. How many serial orders are possible?",
      6,
      0,
      "The number of permutations is 3! = 6.",
    ],
  },
  {
    topic: "IP Addressing",
    mcq: [
      "Which prefix has 256 total IPv4 addresses?",
      ["/16", "/24", "/26", "/30"],
      1,
      "A /24 leaves eight host bits, representing 2^8 = 256 addresses.",
    ],
    msq: [
      "Which are RFC 1918 private IPv4 addresses?",
      ["10.1.2.3", "172.16.0.1", "192.168.1.1", "8.8.8.8"],
      [0, 1, 2],
      "The private blocks are 10/8, 172.16/12 and 192.168/16. 8.8.8.8 is outside them.",
    ],
    nat: [
      "How many total IPv4 addresses, including reserved network and broadcast positions, are in a /29 block?",
      8,
      0,
      "32−29 = 3 host bits give 2^3 = 8 total addresses.",
    ],
  },
  {
    topic: "Transport Layer",
    mcq: [
      "Which transport protocol provides an ordered reliable byte stream?",
      ["UDP", "TCP", "ARP", "ICMP"],
      1,
      "TCP provides an ordered reliable byte stream; UDP supplies datagrams without that guarantee.",
    ],
    msq: [
      "Which statements about TCP and UDP are true?",
      [
        "TCP uses acknowledgments and retransmissions",
        "UDP preserves application datagram boundaries",
        "UDP guarantees delivery",
        "Both use port numbers",
      ],
      [0, 1, 3],
      "TCP recovers losses, UDP provides datagrams without guaranteed delivery, and both identify endpoints using ports.",
    ],
    nat: [
      "A TCP sender transmits 1000 payload bytes starting at sequence number 5000. With all bytes received in order, what next sequence number is acknowledged?",
      6000,
      0,
      "TCP acknowledges the next expected byte: 5000+1000 = 6000.",
    ],
  },
];
export const gateDemoQuestions = topics
  .flatMap((t, i) => {
    const common = {
      topic: t.topic,
      sourceLabel: "DEMO" as const,
      sourceName: "Codeverse CS workflow demo (original)",
      difficulty: ["Easy", "Medium", "Hard"][i % 3],
    };
    return [
      {
        ...common,
        id: `demo-cs-${String(i * 3 + 1).padStart(3, "0")}`,
        type: "MCQ" as const,
        text: t.mcq[0],
        options: t.mcq[1],
        correctOptions: [t.mcq[2]],
        numericAnswer: null,
        numericTolerance: 0,
        explanation: t.mcq[3],
      },
      {
        ...common,
        id: `demo-cs-${String(i * 3 + 2).padStart(3, "0")}`,
        type: "MSQ" as const,
        text: t.msq[0],
        options: t.msq[1],
        correctOptions: t.msq[2],
        numericAnswer: null,
        numericTolerance: 0,
        explanation: t.msq[3],
      },
      {
        ...common,
        id: `demo-cs-${String(i * 3 + 3).padStart(3, "0")}`,
        type: "NAT" as const,
        text: t.nat[0],
        options: [],
        correctOptions: [],
        numericAnswer: t.nat[1],
        numericTolerance: t.nat[2],
        explanation: t.nat[3],
      },
    ];
  })
  .map((q, i) => ({
    ...q,
    marks: i < 30 ? 1 : 2,
    negativeMarks: q.type === "MCQ" ? (i < 30 ? 1 : 2) / 3 : 0,
  }));
