import { newQuickJSWASMModuleFromVariant, newVariant } from "quickjs-emscripten-core";
import variant from "@jitl/quickjs-wasmfile-release-sync";
import type { SqlJsStatic } from "sql.js";
import { limits, type ExecutionResult } from "../../lib/ide/languages";
const worker = self as unknown as {
  onmessage: ((e: MessageEvent) => void) | null;
  postMessage: (data: unknown) => void;
  importScripts: (...urls: string[]) => void;
  initSqlJs: (options: object) => Promise<SqlJsStatic>;
};
worker.onmessage = async (event) => {
  const { executionId, languageId, source, stdin } = event.data;
  const started = performance.now();
  const result: ExecutionResult = {
    executionId,
    status: "SUCCEEDED",
    stdout: "",
    stderr: "",
    compilerErrors: "",
    exitCode: 0,
    durationMs: 0,
    runtimeVersion: null,
  };
  try {
    if (
      typeof source !== "string" ||
      typeof stdin !== "string" ||
      new TextEncoder().encode(source).length > limits.sourceBytes ||
      new TextEncoder().encode(stdin).length > limits.inputBytes
    )
      throw new Error("Source or input limit exceeded.");
    if (languageId === "javascript") {
      const engine = await newQuickJSWASMModuleFromVariant(
        newVariant(variant, { wasmLocation: "/ide-assets/quickjs.wasm" }),
      );
      const runtime = engine.newRuntime();
      runtime.setMemoryLimit(limits.memoryBytes);
      runtime.setMaxStackSize(256 * 1024);
      const deadline = Date.now() + limits.wallMs;
      runtime.setInterruptHandler(() => Date.now() >= deadline);
      const vm = runtime.newContext();
      let outputSize = 0;
      const append = (stream: "stdout" | "stderr", text: string) => {
        outputSize += new TextEncoder().encode(text).length;
        if (outputSize > limits.outputBytes) throw new Error("Output limit exceeded.");
        result[stream] += text;
      };
      const log = vm.newFunction("log", (...args) =>
        append("stdout", args.map((a) => vm.getString(a)).join(" ") + "\n"),
      );
      const error = vm.newFunction("error", (...args) =>
        append("stderr", args.map((a) => vm.getString(a)).join(" ") + "\n"),
      );
      const consoleObject = vm.newObject();
      vm.setProp(consoleObject, "log", log);
      vm.setProp(consoleObject, "error", error);
      vm.setProp(vm.global, "console", consoleObject);
      const lines = stdin.split(/\r?\n/);
      let line = 0;
      const read = vm.newFunction("readline", () =>
        line < lines.length ? vm.newString(lines[line++]) : vm.undefined,
      );
      vm.setProp(vm.global, "readline", read);
      try {
        const evaluated = vm.evalCode(source, "main.js");
        if (evaluated.error) {
          const message = vm.dump(evaluated.error);
          evaluated.error.dispose();
          result.status = Date.now() >= deadline ? "TIMED_OUT" : "FAILED";
          result.exitCode = 1;
          const text =
            `${message?.name ?? "Error"}: ${message?.message ?? "Execution failed"}`.slice(
              0,
              limits.outputBytes - outputSize,
            );
          if (message?.name === "SyntaxError") result.compilerErrors = text;
          else result.stderr += text;
        } else {
          evaluated.value.dispose();
          if (runtime.hasPendingJob())
            throw new Error(
              "Asynchronous jobs are not supported in this synchronous practice runtime.",
            );
        }
        result.runtimeVersion = "QuickJS / quickjs-emscripten 0.32.0";
      } finally {
        read.dispose();
        log.dispose();
        error.dispose();
        consoleObject.dispose();
        vm.dispose();
        runtime.dispose();
      }
    } else if (languageId === "sql") {
      worker.importScripts("/ide-assets/sql-wasm.js");
      const SQL = await worker.initSqlJs({ locateFile: () => "/ide-assets/sql-wasm.wasm" });
      const db = new SQL.Database();
      try {
        // No host database connection, filesystem persistence or custom extension functions.
        db.run(
          "PRAGMA hard_heap_limit=33554432; PRAGMA max_page_count=256; CREATE TABLE courses(id INTEGER PRIMARY KEY,title TEXT); CREATE TABLE students(id INTEGER PRIMARY KEY,name TEXT); CREATE TABLE enrollments(student_id INTEGER,course_id INTEGER); INSERT INTO courses VALUES(1,'Python'),(2,'Web'); INSERT INTO students VALUES(1,'Asha'),(2,'Dev'); INSERT INTO enrollments VALUES(1,1),(2,1),(2,2);",
        );
        result.runtimeVersion = `SQLite ${db.exec("SELECT sqlite_version()")[0].values[0][0]}`;
        // Read-only practice. Allow SELECT/WITH only (ignoring leading comments); SQLite additionally enforces query_only.
        const normalizedQuery = source.replace(/^\s*(?:--[^\n]*\r?\n|\/\*[\s\S]*?\*\/|\s)*/g, "");
        if (
          !/^(SELECT|WITH)\b/i.test(normalizedQuery) ||
          /\b(ATTACH|DETACH|PRAGMA|load_extension|readfile|writefile)\b/i.test(source)
        )
          throw new Error(
            "Use SELECT or WITH queries against the sample schema. External resources and database changes are disabled.",
          );
        db.run("PRAGMA query_only=ON");
        result.tables = [];
        let rows = 0;
        let bytes = 0;
        for (const statement of db.iterateStatements(source)) {
          const columns = statement.getColumnNames();
          bytes += new TextEncoder().encode(JSON.stringify(columns)).length;
          if (bytes > limits.outputBytes || result.tables.length >= 20)
            throw new Error("Output limit exceeded.");
          const values: (string | number | null)[][] = [];
          while (statement.step()) {
            if (++rows > limits.rows)
              throw new Error(`Result limit exceeded (${limits.rows} rows). Add LIMIT.`);
            const row = statement
              .get()
              .map((v) => (v instanceof Uint8Array ? `[${v.length} byte blob]` : v));
            bytes += new TextEncoder().encode(JSON.stringify(row)).length;
            if (bytes > limits.outputBytes) throw new Error("Output limit exceeded.");
            values.push(row);
          }
          result.tables.push({ columns, values });
        }
        result.stdout = `${rows} row(s). Each run starts with fresh sample data.`;
      } finally {
        db.close();
      }
    } else throw new Error("This runtime is unavailable.");
  } catch (error) {
    result.status = "FAILED";
    result.exitCode = 1;
    result.stderr = (error instanceof Error ? error.message : "Execution failed.").slice(
      0,
      limits.outputBytes,
    );
    result.tables = undefined;
  }
  result.durationMs = Math.round(performance.now() - started);
  worker.postMessage(result);
};
