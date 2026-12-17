"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CodeEditor } from "@/features/ide/code-editor";
import { AssistantPanel } from "@/features/ide/assistant-panel";
import { applyProposal } from "@/lib/ai-workspace";
import {
  language,
  languageId,
  languages,
  limits,
  starterFiles,
  webFiles,
  type ExecutionResult,
  type Language,
} from "@/lib/ide/languages";
import { previewDocument } from "@/lib/ide/preview";
import { api } from "@/hooks/use-action";
type Project = {
  id: string;
  name: string;
  languageId: string;
  files: Record<string, string>;
  stdin: string;
  version: number;
};
type Catalog = (Language & { courses: { title: string; slug: string }[]; projects: string[] })[];
type Exercise = {
  id: string;
  title: string;
  language: string;
  statement: string;
  starterCode: string;
  evaluationMode: string;
  lessonId: string;
  lesson?: { module: { course: { slug: string } } };
  submissions: { source: string; answer: string; status: string; feedback: string }[];
};
export function Playground({
  catalog,
  exercise,
  lessonStarter,
  authenticated = true,
  embedded = false,
  onSubmission,
}: {
  catalog?: Catalog;
  exercise?: Exercise;
  lessonStarter?: { language: string; code: string; title: string; web?: boolean };
  authenticated?: boolean;
  embedded?: boolean;
  onSubmission?: (result: { status: string; feedback: string }) => void;
}) {
  const catalogList: Catalog =
    catalog ??
    languages.map((entry) => ({ ...entry, courses: [], projects: [] }));
  const initialId = languageId(exercise?.language ?? lessonStarter?.language ?? "html") ?? "html";
  const [selected, setSelected] = useState(initialId);
  const initialWeb = ["html", "css"].includes(initialId) || Boolean(lessonStarter?.web);
  const initialFile =
    initialId === "css"
      ? "style.css"
      : lessonStarter?.web
        ? "main.js"
        : Object.keys(starterFiles(initialId))[0];
  function contextFiles(resume: boolean) {
    const base = initialWeb ? { ...webFiles } : starterFiles(initialId);
    if (exercise)
      base[initialFile] = (resume && exercise.submissions[0]?.source) || exercise.starterCode;
    if (lessonStarter) {
      if (initialWeb) base["main.js"] = "";
      base[initialFile] = lessonStarter.code;
    }
    return base;
  }
  const [files, setFiles] = useState<Record<string, string>>(() => contextFiles(true));
  const [selection, setSelection] = useState("");
  const [file, setFile] = useState(initialFile);
  const [stdin, setStdin] = useState("");
  const [name, setName] = useState(exercise?.title ?? lessonStarter?.title ?? "My coding project");
  const [saved, setSaved] = useState<{ id: string; version: number } | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [webMode, setWebMode] = useState(initialWeb);
  const [filter, setFilter] = useState("");
  const [future, setFuture] = useState(false);
  const [fontSize, setFontSize] = useState(14);
  const [light, setLight] = useState(false);
  const [answer, setAnswer] = useState(exercise?.submissions[0]?.answer ?? "");
  const activeWorker = useRef<Worker | null>(null);
  const remoteController = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const execution = useRef<string | null>(null);
  const lang = language(selected)!;
  const supported = true;
  const cleanup = useCallback(() => {
    activeWorker.current?.terminate();
    activeWorker.current = null;
    remoteController.current?.abort();
    remoteController.current = null;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => () => cleanup(), [cleanup]);
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [dirty]);
  const refresh = useCallback(async () => {
    const response = await fetch("/api/playground/projects");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Unable to load projects.");
    setProjects(data);
  }, []);
  useEffect(() => {
    if (!authenticated || embedded) return;
    const controller = new AbortController();
    void fetch("/api/playground/projects", { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load projects.");
        if (!controller.signal.aborted) setProjects(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setMessage(e.message);
      });
    return () => controller.abort();
  }, [authenticated, embedded]);
  const confirmDiscard = () =>
    !dirty || window.confirm("Discard unsaved edits? Save or download them first if needed.");
  function changeLanguage(id: string) {
    if (!confirmDiscard()) return;
    cleanup();
    setRunning(false);
    setSelected(id);
    const next = starterFiles(id);
    setFiles(next);
    setFile(Object.keys(next)[0]);
    setSaved(null);
    setDirty(false);
    setPreview(null);
    setResult(null);
    setWebMode(["html", "css"].includes(id));
  }
  function stop() {
    cleanup();
    setRunning(false);
    setResult({
      executionId: execution.current ?? crypto.randomUUID(),
      status: "CANCELLED",
      stdout: "",
      stderr: "Execution stopped.",
      compilerErrors: "",
      exitCode: null,
      durationMs: 0,
      runtimeVersion: lang.version,
    });
  }
  function run() {
    if (running || !supported) return;
    if (webMode) {
      setPreview(previewDocument(files));
      setMessage("Preview refreshed. This is browser rendering, not a graded submission.");
      return;
    }
    const source = files[file] ?? "";
    if (
      new TextEncoder().encode(source).length > limits.sourceBytes ||
      new TextEncoder().encode(stdin).length > limits.inputBytes
    ) {
      setMessage("Source or input limit exceeded.");
      return;
    }
    cleanup();
    const id = crypto.randomUUID();
    execution.current = id;
    setResult(null);
    setRunning(true);
    const started = performance.now();
    const fail = (status: ExecutionResult["status"], stderr: string) => {
      cleanup();
      setRunning(false);
      setResult({
        executionId: id,
        status,
        stdout: "",
        stderr,
        compilerErrors: "",
        exitCode: null,
        durationMs: Math.round(performance.now() - started),
        runtimeVersion: lang.version,
      });
    };

    if (lang.adapter === "remote-required") {
      const controller = new AbortController();
      remoteController.current = controller;
      timer.current = setTimeout(
        () => {
          controller.abort();
          fail("TIMED_OUT", "Execution time limit reached.");
        },
        limits.wallMs + 5000,
      );

      fetch("/api/playground/execute", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ languageId: selected, source, stdin }),
      })
        .then(async (response) => {
          const data = await response.json();
          if (controller.signal.aborted) return;
          cleanup();
          setRunning(false);
          if (data && typeof data.status === "string") {
            setResult(data);
          } else {
            fail("FAILED", data.error ?? "Execution failed.");
          }
        })
        .catch((err) => {
          if (!controller.signal.aborted) {
            fail("FAILED", err instanceof Error ? err.message : "Execution failed.");
          }
        });
      return;
    }

    const worker = new Worker("/ide-assets/runtime.js");
    activeWorker.current = worker;
    worker.onmessage = (event) => {
      if (event.data.executionId !== id) return;
      setResult(event.data);
      cleanup();
      setRunning(false);
    };
    worker.onerror = () =>
      fail("FAILED", "The browser runtime could not start. Reload and try again.");
    timer.current = setTimeout(
      () => fail("TIMED_OUT", "Execution time limit reached; worker terminated."),
      limits.wallMs + 2000,
    );
    worker.postMessage({ executionId: id, languageId: selected, source, stdin });
  }
  async function save(copy = false) {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/playground/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(saved && !copy ? saved : {}),
          name: copy ? `${name.slice(0, 73)} (copy)` : name,
          languageId: selected,
          files,
          stdin,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setSaved({ id: data.id, version: data.version });
      setName(data.name);
      setDirty(false);
      await refresh();
      setMessage("Project saved to your account.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (
      !saved ||
      !window.confirm("Delete this saved project? Download a copy first if you need it.")
    )
      return;
    setBusy(true);
    try {
      const response = await fetch("/api/playground/projects", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(saved),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setSaved(null);
      setDirty(true);
      await refresh();
      setMessage("Saved project deleted. Your current editor copy is still available.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Delete failed.");
    } finally {
      setBusy(false);
    }
  }
  function open(project: Project) {
    if (!confirmDiscard()) return;
    cleanup();
    setRunning(false);
    setSelected(project.languageId);
    setFiles(project.files);
    setFile(Object.keys(project.files)[0]);
    setName(project.name);
    setStdin(project.stdin);
    setSaved({ id: project.id, version: project.version });
    setDirty(false);
    setWebMode("index.html" in project.files);
    setPreview(null);
    setResult(null);
  }
  async function submitExercise(submit: boolean) {
    if (!exercise) return;
    setBusy(true);
    try {
      const data = await api<{ status: string; feedback: string }>("exercise", {
        exerciseId: exercise.id,
        source: files[file],
        answer,
        submit,
        requestId: crypto.randomUUID(),
      });
      setMessage(data.feedback);
      onSubmission?.(data);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Submission failed.");
    } finally {
      setBusy(false);
    }
  }
  const editorId = file.endsWith(".html")
    ? "html"
    : file.endsWith(".css")
      ? "css"
      : file.endsWith(".js")
        ? "javascript"
        : selected;
  const options = catalogList.filter(
    (l) =>
      (future || l.courses.length || l.projects.length || ["c", "cpp"].includes(l.id)) &&
      `${l.name} ${l.category}`.toLowerCase().includes(filter.toLowerCase()),
  );
  return (
    <div className={embedded ? "stack playground-embedded" : "stack"}>
      {!embedded && (
        <div className="notice">
          Course-first coding workspace. JavaScript practice and SQLite run locally in disposable
          browser workers. Python, Java and backend languages run in isolated execution sandboxes.
          Local runs never award course credit.
        </div>
      )}
      {!embedded && !authenticated && (
        <p>
          <Link href="/sign-in">Sign in</Link> to save projects and submit course exercises. Local
          practice, copying and downloading are available now.
        </p>
      )}
      {exercise && (
        <section className="card">
          <h2>{exercise.title}</h2>
          <p>{exercise.statement}</p>
          {!embedded && exercise.lesson && (
            <Link href={`/learn/${exercise.lesson.module.course.slug}/${exercise.lessonId}`}>
              Return to lesson
            </Link>
          )}
        </section>
      )}
      {!embedded && (
      <div className="ide-toolbar">
        <label>
          Find language
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search languages"
          />
        </label>
        <label>
          Language
          <select
            value={selected}
            onChange={(e) => changeLanguage(e.target.value)}
            disabled={running || busy || Boolean(exercise)}
          >
            {!options.some((l) => l.id === selected) && (
              <option value={selected}>{lang.name}</option>
            )}
            {["Programming", "Web", "Database"].map((category) => (
              <optgroup label={category} key={category}>
                {options
                  .filter((l) => l.category === category)
                  .map((l) => (
                    <option value={l.id} key={l.id}>
                      {l.name} ·{" "}
                      {l.adapter === "remote-required"
                        ? ["python", "java"].includes(l.id)
                          ? "Backend runner"
                          : "Remote runner"
                        : l.adapter === "preview"
                          ? "Preview"
                          : "Browser practice"}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label>
          Font size
          <select value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))}>
            {[12, 14, 16, 18, 20].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Editor theme
          <select
            value={light ? "light" : "dark"}
            onChange={(e) => setLight(e.target.value === "light")}
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </label>
      </div>
      )}
      {!embedded && (
        <>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={future}
              onChange={(e) => setFuture(e.target.checked)}
            />
            Show future languages (plain-text editing; runners unavailable)
          </label>
          <p className="tiny muted">
            {lang.version ?? "No runtime deployed"} ·{" "}
            {catalogList
              .find((l) => l.id === selected)
              ?.courses.map((c) => c.title)
              .join(", ") || "Project, draft or future course language"}
            {selected === "javascript" &&
              " · Synchronous ECMAScript, console.log/error and readline(); no Node.js, DOM, timers or imports in console mode."}
          </p>
        </>
      )}
      {!supported && (
        <p className="notice">
          {lang.name} execution is unavailable until a dedicated isolated compiler service is
          configured and independently tested. You can edit, save, download and submit existing
          exercises for review.
        </p>
      )}
      <div className={embedded ? "stack" : "ide-layout"}>
        <section className="card stack">
          {!embedded && (
            <label>
              Project name
              <input
                maxLength={80}
                value={name}
                disabled={busy}
                onChange={(e) => {
                  setName(e.target.value);
                  setDirty(true);
                }}
              />
            </label>
          )}
          {!embedded && selected === "javascript" && (
            <Button
              variant="secondary"
              disabled={running || busy}
              onClick={() => {
                if (!confirmDiscard()) return;
                setWebMode(!webMode);
                const next = webMode ? starterFiles("javascript") : { ...webFiles };
                setFiles(next);
                setFile(webMode ? "main.js" : "index.html");
                setSaved(null);
                setDirty(true);
                setPreview(null);
              }}
            >
              Switch to {webMode ? "console" : "web preview"}
            </Button>
          )}
          <div className="tabs" role="tablist" aria-label="Source files">
            {Object.keys(files).map((f) => (
              <button key={f} role="tab" aria-selected={file === f} onClick={() => setFile(f)}>
                {f}
              </button>
            ))}
          </div>
          <CodeEditor
            onSelection={setSelection}
            readOnly={busy}
            value={files[file] ?? ""}
            language={editorId}
            fontSize={fontSize}
            light={light}
            onChange={(value) => {
              setFiles((old) => ({ ...old, [file]: value }));
              setDirty(true);
            }}
            onRun={run}
            onSave={() => void save()}
          />
          <p className="tiny muted">
            Ctrl/Cmd+Enter: run · Ctrl/Cmd+S: save · Tab: indent · Escape then Tab: leave editor.{" "}
            {dirty ? "Unsaved changes" : "No unsaved changes"}
          </p>
          {!webMode && (
            <label>
              Standard input
              <textarea
                disabled={busy}
                rows={3}
                maxLength={limits.inputBytes}
                value={stdin}
                onChange={(e) => {
                  setStdin(e.target.value);
                  setDirty(true);
                }}
                placeholder={
                  lang.stdin ? "One input per line" : "Saved for a future backend runtime"
                }
              />
            </label>
          )}
          <div className="row wrap">
            <Button onClick={run} disabled={!supported || running}>
              {running ? "Running…" : "Run code"}
            </Button>
            {!webMode && (
              <Button onClick={stop} disabled={!running} variant="secondary">
                Stop execution
              </Button>
            )}
            {webMode && (
              <Button onClick={() => setPreview(null)} variant="secondary">
                Close preview
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                if (!confirmDiscard()) return;
                cleanup();
                setRunning(false);
                const context = selected === initialId && (exercise || lessonStarter);
                const next = context
                  ? contextFiles(false)
                  : webMode
                    ? { ...webFiles }
                    : starterFiles(selected);
                setFiles(next);
                setFile(context ? initialFile : Object.keys(next)[0]);
                if (context) setWebMode(initialWeb);
                setDirty(true);
                setPreview(null);
                setResult(null);
              }}
            >
              Reset code
            </Button>
            <Button variant="secondary" onClick={() => setResult(null)}>
              Clear output
            </Button>
          </div>
          {!embedded && (
            <div className="row wrap">
              <Button disabled={busy || !authenticated} onClick={() => void save()}>
                Save code
              </Button>
              <Button
                disabled={busy || !authenticated}
                variant="secondary"
                onClick={() => void save(true)}
              >
                Save as copy
              </Button>
              <Button disabled={busy || !saved} variant="secondary" onClick={() => void remove()}>
                Delete saved project
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  void navigator.clipboard
                    .writeText(files[file])
                    .then(() => setMessage("Code copied."))
                    .catch(() => setMessage("Copy unavailable; select the code and copy manually."))
                }
              >
                Copy code
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  const url = URL.createObjectURL(new Blob([files[file]], { type: "text/plain" }));
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = file;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                }}
              >
                Download source
              </Button>
            </div>
          )}
          {exercise && (
            <div className="stack">
              {exercise.evaluationMode !== "REVIEW" && (
                <label>
                  Exercise response
                  <input
                    maxLength={2000}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                </label>
              )}
              <p className="tiny">
                {exercise.evaluationMode === "REVIEW"
                  ? "This exercise requires human review. Running code cannot mark it passed."
                  : "Response checking uses the existing server-side answer rules, not browser execution results."}
              </p>
              <div className="row wrap">
                {!embedded && (
                  <Button
                    disabled={busy}
                    variant="secondary"
                    onClick={() => void submitExercise(false)}
                  >
                    Save exercise draft
                  </Button>
                )}
                <Button disabled={busy} onClick={() => void submitExercise(true)}>
                  {exercise.evaluationMode === "REVIEW" ? "Submit for review" : "Check response"}
                </Button>
              </div>
            </div>
          )}
        </section>
        <aside className="stack">
          {!embedded && (
            <AssistantPanel
              key={saved?.id ?? selected}
              files={files}
              file={file}
              language={selected}
              selection={selection}
              diagnostics={
                result ? `${result.status}\n${result.stderr}\n${result.compilerErrors}` : ""
              }
              projectId={saved?.id}
              authenticated={authenticated}
              onApply={(proposal, undo) => {
                setFiles(applyProposal(files, proposal, undo));
                setDirty(true);
                setPreview(null);
                setResult(null);
              }}
            />
          )}
          <section className="card">
            <h2>{webMode ? "Preview" : "Execution output"}</h2>
            {webMode ? (
              <>
                {preview && (
                  <iframe
                    title="Sandboxed code preview"
                    sandbox="allow-scripts"
                    referrerPolicy="no-referrer"
                    srcDoc={preview}
                    className="preview-frame"
                  />
                )}
                <p className="tiny muted">
                  Opaque-origin preview; network, forms, popups and parent access blocked. Browser
                  preview has no enforceable CPU/memory quota; avoid unbounded scripts. Close
                  preview removes it.
                </p>
              </>
            ) : (
              <>
                <p role="status" data-testid="execution-status">
                  {running ? "RUNNING" : (result?.status ?? "Ready")}
                </p>
                <h3>Standard output</h3>
                <pre data-testid="stdout" className="ide-output">
                  {result?.stdout || "—"}
                </pre>
                <h3>Errors</h3>
                <pre data-testid="stderr" className="ide-output">
                  {result?.stderr || "—"}
                </pre>
                <h3>Compilation / syntax errors</h3>
                <pre data-testid="compiler-errors" className="ide-output">
                  {result?.compilerErrors || "—"}
                </pre>
                {result && (
                  <p className="tiny">
                    {result.durationMs} ms · exit {result.exitCode ?? "not available"} ·{" "}
                    {result.runtimeVersion ?? "unknown version"}
                  </p>
                )}
                {result?.tables?.map((table, i) => (
                  <div className="ide-table" key={i}>
                    <table>
                      <thead>
                        <tr>
                          {table.columns.map((c, n) => (
                            <th key={n}>{c}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {table.values.map((row, n) => (
                          <tr key={n}>
                            {row.map((v, j) => (
                              <td key={j}>{v === null ? "NULL" : String(v)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </>
            )}
          </section>
          {!embedded && selected === "sql" && (
            <section className="card">
              <h3>Disposable SQLite schema</h3>
              <pre className="ide-output">
                courses(id, title){"\n"}students(id, name){"\n"}enrollments(student_id, course_id)
              </pre>
              <p className="tiny">
                SELECT/WITH only; joins, grouping and subqueries supported. Every run resets the
                sample data. 200 rows / 32 KB output maximum. PostgreSQL-specific functions are not
                supported.
              </p>
            </section>
          )}
          {!embedded && (
            <section className="card">
              <h3>Recent saved projects</h3>
              {!projects.length && <p>No saved projects yet.</p>}
              {projects.map((p) => (
                <p key={p.id}>
                  <button
                    className="text-link"
                    disabled={busy || Boolean(exercise)}
                    onClick={() => open(p)}
                  >
                    {p.name} · {language(p.languageId)?.name}
                  </button>
                </p>
              ))}
            </section>
          )}
        </aside>
      </div>
      <p role="status" className="notice">
        {message ||
          (embedded
            ? "Run your code, then submit the exercise response to unlock the linked checkpoint. Browser runs are not graded."
            : "Save to your account to resume after logout or restart. Unsaved source stays in this tab only.")}
      </p>
    </div>
  );
}
