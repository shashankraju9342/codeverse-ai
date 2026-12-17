export const limits = {
  sourceBytes: 60000,
  inputBytes: 10000,
  outputBytes: 32000,
  wallMs: 3000,
  memoryBytes: 16 * 1024 * 1024,
  rows: 200,
};
export type Language = {
  id: string;
  name: string;
  syntax: string;
  extension: string;
  adapter: "remote-required" | "quickjs-worker" | "sqlite-worker" | "preview";
  version: string | null;
  starter: string;
  stdin: boolean;
  preview: boolean;
  category: string;
  limits: typeof limits;
};
const entries = [
  ["python", "Python", "py", 'name = input()\nprint(f"Hello, {name}!")'],
  [
    "java",
    "Java",
    "java",
    'import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner input = new Scanner(System.in);\n    System.out.println("Hello, " + input.nextLine());\n  }\n}',
  ],
  [
    "c",
    "C",
    "c",
    '#include <stdio.h>\nint main(void) { char name[80]; if (scanf("%79s", name) == 1) printf("Hello, %s\\n", name); return 0; }',
  ],
  [
    "cpp",
    "C++",
    "cpp",
    '#include <iostream>\n#include <string>\nint main() { std::string name; std::getline(std::cin, name); std::cout << "Hello, " << name << "\\n"; }',
  ],
  [
    "javascript",
    "JavaScript",
    "js",
    'const name = readline() || "Codeverse";\nconsole.log(`Hello, ${name}!`);',
  ],
  [
    "typescript",
    "TypeScript",
    "ts",
    'const message: string = "Hello, Codeverse!";\nconsole.log(message);',
  ],
  [
    "html",
    "HTML",
    "html",
    '<main>\n  <h1>Hello, Codeverse.</h1>\n  <button id="greet">Say hello</button>\n  <p id="output" aria-live="polite"></p>\n</main>',
  ],
  [
    "css",
    "CSS",
    "css",
    "body { font-family: system-ui; padding: 2rem; background: #f5f3ff; color: #292043; }\nbutton { padding: 12px 20px; }",
  ],
  [
    "sql",
    "SQL",
    "sql",
    "SELECT c.title, COUNT(e.student_id) AS learners\nFROM courses c LEFT JOIN enrollments e ON c.id = e.course_id\nGROUP BY c.id, c.title ORDER BY c.id;",
  ],
  ...[
    ["csharp", "C#", "cs"],
    ["go", "Go", "go"],
    ["rust", "Rust", "rs"],
    ["kotlin", "Kotlin", "kt"],
    ["swift", "Swift", "swift"],
    ["php", "PHP", "php"],
    ["ruby", "Ruby", "rb"],
    ["bash", "Bash", "sh"],
    ["perl", "Perl", "pl"],
    ["r", "R", "r"],
    ["julia", "Julia", "jl"],
    ["dart", "Dart", "dart"],
    ["scala", "Scala", "scala"],
    ["lua", "Lua", "lua"],
  ].map(([id, name, ext]) => [id, name, ext, ""]),
];
export const languages: Language[] = entries.map(([id, name, extension, starter]) => ({
  id,
  name,
  extension,
  starter,
  syntax: id,
  adapter:
    id === "javascript"
      ? "quickjs-worker"
      : id === "sql"
        ? "sqlite-worker"
        : ["html", "css"].includes(id)
          ? "preview"
          : "remote-required",
  version:
    id === "javascript"
      ? "QuickJS (WASM package 0.32.0)"
      : id === "sql"
        ? "SQLite WASM (version reported on run)"
        : ["python", "java", "c", "cpp"].includes(id)
          ? "Isolated runner (version reported on run)"
          : null,
  stdin: ["javascript", "python", "java", "c", "cpp"].includes(id),
  preview: ["html", "css", "javascript"].includes(id),
  category: ["html", "css", "javascript", "typescript"].includes(id)
    ? "Web"
    : id === "sql"
      ? "Database"
      : "Programming",
  limits: { ...limits, memoryBytes: id === "sql" ? 32 * 1024 * 1024 : limits.memoryBytes },
}));
export function languageId(value: string) {
  const normalized = value.toLowerCase().trim();
  const aliases: Record<string, string> = {
    js: "javascript",
    ts: "typescript",
    "c++": "cpp",
    "c#": "csharp",
    sh: "bash",
    postgresql: "sql",
  };
  const id = aliases[normalized] ?? normalized;
  return languages.find((l) => l.id === id)?.id;
}
export function language(value: string) {
  return languages.find((l) => l.id === languageId(value));
}
export const webFiles = {
  "index.html": language("html")!.starter,
  "style.css": language("css")!.starter,
  "main.js":
    'document.querySelector("#greet").addEventListener("click", () => {\n  document.querySelector("#output").textContent = "Your journey starts here!";\n});',
};
export function starterFiles(id: string): Record<string, string> {
  const l = language(id)!;
  return l.adapter === "preview"
    ? { ...webFiles }
    : { [id === "java" ? "Main.java" : `main.${l.extension}`]: l.starter };
}
export type ExecutionResult = {
  executionId: string;
  status: "SUCCEEDED" | "FAILED" | "TIMED_OUT" | "CANCELLED" | "UNAVAILABLE";
  stdout: string;
  stderr: string;
  compilerErrors: string;
  exitCode: number | null;
  durationMs: number;
  runtimeVersion: string | null;
  tables?: { columns: string[]; values: (string | number | null)[][] }[];
};
