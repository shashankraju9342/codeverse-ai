export const catalogPlan: Record<string, string[]> = {
  Programming: [
    "Python",
    "Java",
    "C",
    "C++",
    "JavaScript",
    "TypeScript",
    "C#",
    "Go",
    "Rust",
    "Kotlin",
    "Swift",
  ],
  "Web Development": [
    "HTML",
    "CSS",
    "Responsive web design",
    "JavaScript for the web",
    "React",
    "Next.js",
    "Node.js",
    "Express.js",
    "Backend development",
    "REST APIs",
    "Database integration",
    "Authentication and authorization",
    "Full-stack development",
    "Web application security",
  ],
  "Computer Science": [
    "Data Structures",
    "Algorithms",
    "Object-Oriented Programming",
    "DBMS",
    "Operating Systems",
    "Computer Networks",
    "Computer Organization",
    "Software Engineering",
    "Discrete Mathematics",
    "Theory of Computation",
    "Compiler Design",
  ],
  "AI & Data": [
    "Python for data science",
    "NumPy",
    "Pandas",
    "Data visualization",
    "Statistics",
    "Machine Learning",
    "Deep Learning",
    "Natural Language Processing",
    "Computer Vision",
    "Generative AI",
    "Large Language Models",
    "AI application development",
    "Responsible AI",
  ],
  "Cloud & DevOps": [
    "Linux",
    "Git and GitHub",
    "Docker",
    "CI/CD",
    "Kubernetes",
    "Cloud fundamentals",
    "AWS fundamentals",
    "Azure fundamentals",
    "Infrastructure as Code",
    "Monitoring and observability",
  ],
  Cybersecurity: [
    "Cybersecurity fundamentals",
    "Networking security",
    "Web application security",
    "Secure coding",
    "Cryptography fundamentals",
    "Identity and access management",
    "Defensive monitoring",
    "Authorized ethical security testing",
  ],
  Career: [
    "Quantitative aptitude",
    "Logical reasoning",
    "Technical interviews",
    "Coding interviews",
    "DSA interviews",
    "System design",
    "Resume and portfolio",
    "Behavioral interviews",
  ],
};
export type RoadmapStage = {
  stage: string;
  modules: string[];
  outcome: string;
  project: string;
  assessment: string;
};
const stage = (
  stage: string,
  modules: string[],
  outcome: string,
  project: string,
): RoadmapStage => ({
  stage,
  modules,
  outcome,
  project,
  assessment:
    "Complete the lessons, pass each module quiz and required exercises, and receive project approval. Planned modules are not yet available.",
});
export const flagshipRoadmaps: Record<string, RoadmapStage[]> = {
  "python-foundations": [
    stage(
      "BEGINNER",
      [
        "Variables, data types and operators",
        "Control flow, functions and tests",
        "Files, exceptions and modules",
      ],
      "Write and test small scripts with explicit input contracts.",
      "Booking receipt calculator",
    ),
    stage(
      "INTERMEDIATE",
      [
        "Collections and algorithmic thinking",
        "Classes, typing and packaging",
        "HTTP clients, SQL and automated tests",
      ],
      "Design reusable packages and robust data-processing applications.",
      "Expense tracker with SQLite locally and validated imports",
    ),
    stage(
      "ADVANCED",
      [
        "Iterators, generators and profiling",
        "Concurrency, async IO and failure handling",
        "Secure services and deployment",
      ],
      "Measure bottlenecks and design observable, reliable Python services.",
      "Versioned task API with integration tests",
    ),
    stage(
      "FINAL PROJECT",
      ["Capstone design, implementation and review"],
      "Deliver a documented, tested application and explain tradeoffs.",
      "Durable job-processing service",
    ),
    stage(
      "FINAL ASSESSMENT",
      ["Code tracing, debugging, design and live reasoning"],
      "Demonstrate independent skill; specialist ML/GPU extensions remain outside the core.",
      "Capstone demonstration and review",
    ),
  ],
  "java-programming": [
    stage(
      "BEGINNER",
      [
        "Values, expressions and debugging",
        "Control flow, methods and arrays",
        "Classes, objects and encapsulation",
      ],
      "Compile, debug and test small programs using explicit types.",
      "Ticket price calculator",
    ),
    stage(
      "INTERMEDIATE",
      [
        "Interfaces, collections and generics",
        "Exceptions, streams and file IO",
        "JUnit, SQL and service boundaries",
      ],
      "Choose collections, test behavior and persist application data.",
      "Library lending application",
    ),
    stage(
      "ADVANCED",
      [
        "Concurrency and the Java memory model",
        "JVM profiling and resource management",
        "Secure APIs, architecture and deployment",
      ],
      "Diagnose contention and design reliable service contracts.",
      "Concurrent inventory service",
    ),
    stage(
      "FINAL PROJECT",
      ["Service capstone and architecture review"],
      "Deliver a documented service with authorization, persistence and failure tests.",
      "Course enrollment backend",
    ),
    stage(
      "FINAL ASSESSMENT",
      ["Tracing, concurrency, debugging and design"],
      "Explain implementation tradeoffs; Android and JVM language internals are specialist follow-ups.",
      "Reviewed service demonstration",
    ),
  ],
  "c-programming": [
    stage(
      "BEGINNER",
      [
        "Compiler toolchain, types and expressions",
        "Control flow, functions and scope",
        "Arrays and null-terminated strings",
      ],
      "Build small programs and interpret compiler diagnostics.",
      "Unit converter",
    ),
    stage(
      "INTERMEDIATE",
      [
        "Pointers, lifetime and memory ownership",
        "Structs, files and error contracts",
        "Testing, sanitizers and modular builds",
      ],
      "Manage resources and diagnose memory errors.",
      "Persistent address book",
    ),
    stage(
      "ADVANCED",
      [
        "Undefined behavior and portability",
        "Data structures, profiling and allocation",
        "System interfaces and secure parsing",
      ],
      "Reason about memory safety, performance and platform boundaries.",
      "Bounded log parser",
    ),
    stage(
      "FINAL PROJECT",
      ["Portable library and integration review"],
      "Document ownership and verify boundary behavior.",
      "CSV processing library",
    ),
    stage(
      "FINAL ASSESSMENT",
      ["Pointer tracing, debugging and design"],
      "Identify undefined behavior; embedded drivers and kernel development are specialist extensions.",
      "Sanitizer-backed code review",
    ),
  ],
  "cpp-programming": [
    stage(
      "BEGINNER",
      [
        "Toolchain, values and functions",
        "Strings, vectors and algorithms",
        "Classes and value semantics",
      ],
      "Use standard containers and clear interfaces.",
      "Study planner",
    ),
    stage(
      "INTERMEDIATE",
      [
        "RAII, ownership and smart pointers",
        "Templates, iterators and generic algorithms",
        "Testing, build systems and exceptions",
      ],
      "Make resource lifetime explicit and reusable.",
      "Searchable document index",
    ),
    stage(
      "ADVANCED",
      [
        "Move semantics and performance measurement",
        "Concurrency and synchronization",
        "API design, safety and interoperability",
      ],
      "Evaluate copy costs and design safe concurrent components.",
      "Concurrent job scheduler",
    ),
    stage(
      "FINAL PROJECT",
      ["Library architecture and performance review"],
      "Deliver portable interfaces, tests and benchmarks.",
      "Versioned indexing library",
    ),
    stage(
      "FINAL ASSESSMENT",
      ["Lifetime, complexity and design reasoning"],
      "Explain tradeoffs; GPU, game-engine internals and template metaprogramming research are outside core.",
      "Independent code review",
    ),
  ],
  "data-structures": [
    stage(
      "BEGINNER",
      [
        "Complexity, invariants and tracing",
        "Arrays, strings and hashing",
        "Stacks, queues and linked lists",
      ],
      "State invariants and choose elementary structures.",
      "Expression validator",
    ),
    stage(
      "INTERMEDIATE",
      [
        "Sorting, searching and recursion",
        "Trees, heaps and graph traversal",
        "Greedy algorithms and dynamic programming",
      ],
      "Compare brute-force and improved approaches with edge cases.",
      "Route explorer",
    ),
    stage(
      "ADVANCED",
      [
        "Advanced graph algorithms",
        "Range queries and amortized analysis",
        "DP state design and interview reasoning",
      ],
      "Prove correctness and explain time/space tradeoffs.",
      "Scheduling optimizer",
    ),
    stage(
      "FINAL PROJECT",
      ["Algorithm engineering and benchmarks"],
      "Connect theoretical cost to measured workload behavior.",
      "Search and ranking prototype",
    ),
    stage(
      "FINAL ASSESSMENT",
      ["Unseen problems, proofs and code review"],
      "Solve and explain original problems without company-origin claims.",
      "Timed reasoning and solution review",
    ),
  ],
  "web-foundations": [
    stage(
      "BEGINNER",
      [
        "Semantic HTML and accessible forms",
        "Responsive CSS and browser tools",
        "JavaScript state, events and validation",
      ],
      "Build responsive keyboard-accessible interfaces.",
      "Personal portfolio",
    ),
    stage(
      "INTERMEDIATE",
      [
        "TypeScript and React components",
        "HTTP, Node APIs and PostgreSQL",
        "Authentication, authorization and tests",
      ],
      "Build a persisted application with server-side access control.",
      "Task management application",
    ),
    stage(
      "ADVANCED",
      [
        "Next.js rendering and data boundaries",
        "Security, observability and performance",
        "Deployment, migrations and recovery",
      ],
      "Diagnose failures and operate a tested full-stack service.",
      "Learning management application",
    ),
    stage(
      "FINAL PROJECT",
      ["Product requirements through staging acceptance"],
      "Deliver accessible workflows with tested backup and recovery.",
      "Team learning portal",
    ),
    stage(
      "FINAL ASSESSMENT",
      ["Security review, debugging and architecture"],
      "Explain measured tradeoffs; distributed-systems specialization is a separate path.",
      "Capstone acceptance review",
    ),
  ],
};
