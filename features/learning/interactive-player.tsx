"use client";
import { useEffect, useReducer, useRef, useState } from "react";
import { CodeEditor } from "@/features/ide/code-editor";
import { SimulationPlayer } from "./simulation-player";
import type { Checkpoint, Evaluation, LessonState, PublicBlock } from "@/lib/interactive/schema";
import type { ExecutionResult } from "@/lib/ide/languages";
import {
  checkpointReducer,
  initialCheckpointState,
  getCheckpointDataAttributes,
} from "@/lib/interactive/machine";
import styles from "./interactive.module.css";

async function request<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(
      data.error || "Request failed. Your editor contents are still available; try saving again.",
    );
  return data;
}

export function TracePlayer({ block }: { block: Extract<PublicBlock, { type: "CODE_TRACE" }> }) {
  const [index, setIndex] = useState(0);
  const frame = block.frames[index];
  return (
    <section className={styles.block} aria-label={block.title}>
      <h3>{block.title}</h3>
      <p>
        Authored trace of this example. Highlighted line is the next line to execute; the last frame
        shows the finished output.
      </p>
      <div className={styles.columns}>
        <pre className={styles.code} aria-label="Traced source">
          {block.code.split("\n").map((line, i) => (
            <span
              key={i}
              className={frame.line === i + 1 ? styles.current : undefined}
              aria-current={frame.line === i + 1 ? "step" : undefined}
            >
              {i + 1}. {line}
              {"\n"}
            </span>
          ))}
        </pre>
        <div aria-live="polite" aria-atomic="true">
          <p>
            Step {index + 1} / {block.frames.length} · Current line {frame.line} · Iteration{" "}
            {frame.iteration < 0 ? "not started" : frame.iteration}
          </p>
          <p>{frame.explanation}</p>
          <dl>
            {Object.entries(frame.variables).map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{JSON.stringify(value)}</dd>
              </div>
            ))}
          </dl>
          <h4>Console output</h4>
          <pre className={styles.code}>{frame.output.join("\n") || "(no output yet)"}</pre>
        </div>
      </div>
      <div className={styles.controls}>
        <button
          type="button"
          className="button secondary"
          disabled={index === 0}
          onClick={() => setIndex((i) => i - 1)}
        >
          Previous step
        </button>
        <button
          type="button"
          className="button"
          disabled={index === block.frames.length - 1}
          onClick={() => setIndex((i) => i + 1)}
        >
          Next step
        </button>
        <button type="button" className="button secondary" onClick={() => setIndex(0)}>
          Reset trace
        </button>
      </div>
    </section>
  );
}

type Assessed = Extract<PublicBlock, { exerciseId: string }>;
function CheckpointPlayer({
  block,
  checkpoint,
  lessonId,
  version,
  onAssessed,
}: {
  block: Assessed;
  checkpoint: Checkpoint;
  lessonId: string;
  version: number;
  onAssessed: () => Promise<void>;
}) {
  const [state, dispatch] = useReducer(checkpointReducer, initialCheckpointState(checkpoint));
  const saveSequence = useRef(0);
  const pendingRequest = useRef<{ signature: string; id: string } | null>(null);

  const busy =
    state.status === "saving" || state.status === "running" || state.status === "evaluating";
  const source = state.source;
  const answer = state.answer;
  const feedback = state.feedback;
  const dirty = state.dirty;
  const hint = state.hint;
  const output = state.output;
  const evaluation = state.evaluation;

  useEffect(() => {
    dispatch({ type: "SYNC_FROM_PROPS", checkpoint });
  }, [checkpoint]);

  useEffect(() => {
    if (!dirty || busy) return;
    const sequence = ++saveSequence.current;
    const timer = setTimeout(() => {
      dispatch({ type: "START_SAVE", mode: "autosave" });
      void request<{ feedback: string }>("/api/learning/interactive", {
        lessonId,
        version,
        blockId: block.id,
        action: "save",
        source,
        answer,
        requestId: crypto.randomUUID(),
      })
        .then((data) => {
          if (sequence === saveSequence.current) {
            dispatch({ type: "SAVE_SUCCEEDED", feedback: data.feedback });
          }
        })
        .catch(() => {
          if (sequence === saveSequence.current) {
            dispatch({
              type: "SAVE_FAILED",
              error: "Autosave failed. Keep this page open and use Save draft to retry.",
            });
          }
        });
    }, 1200);
    return () => {
      clearTimeout(timer);
      saveSequence.current = sequence + 1;
    };
  }, [source, answer, dirty, busy, lessonId, version, block.id]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const act = async (action: "save" | "run" | "submit") => {
    if (busy) return;
    const body = { lessonId, version, blockId: block.id, source, answer };

    if (action === "save") {
      dispatch({ type: "START_SAVE", mode: "manual_save" });
      try {
        await request("/api/learning/interactive", {
          ...body,
          action: "save",
          requestId: crypto.randomUUID(),
        });
        dispatch({ type: "SAVE_SUCCEEDED", feedback: "Draft saved; not assessed." });
      } catch (error) {
        dispatch({
          type: "SAVE_FAILED",
          error: error instanceof Error ? error.message : "Request failed. Try again.",
        });
      }
      return;
    }

    if (action === "run") {
      dispatch({ type: "START_RUN" });
      try {
        await request("/api/learning/interactive", {
          ...body,
          action: "save",
          requestId: crypto.randomUUID(),
        });
        const result = await request<{
          feedback: string;
          execution?: ExecutionResult;
        }>("/api/learning/interactive", { ...body, action: "run", requestId: crypto.randomUUID() });
        dispatch({
          type: "RUN_SUCCEEDED",
          output: result.execution,
          feedback: result.feedback,
        });
      } catch (error) {
        dispatch({
          type: "RUN_FAILED",
          error: error instanceof Error ? error.message : "Request failed. Try again.",
        });
      }
      return;
    }

    if (action === "submit") {
      const signature = JSON.stringify(body);
      if (pendingRequest.current?.signature !== signature) {
        pendingRequest.current = { signature, id: crypto.randomUUID() };
      }
      const reqId = pendingRequest.current.id;
      dispatch({ type: "START_EVALUATION", requestId: reqId });

      try {
        await request("/api/learning/interactive", {
          ...body,
          action: "save",
          requestId: crypto.randomUUID(),
        });
        const result = await request<{
          feedback: string;
          execution?: ExecutionResult;
          evaluation?: Evaluation;
        }>("/api/learning/interactive", { ...body, action, requestId: reqId });
        pendingRequest.current = null;
        dispatch({
          type: "EVALUATION_SUCCEEDED",
          feedback: result.feedback,
          output: result.execution,
          evaluation: result.evaluation,
          mastered: result.evaluation?.passed,
        });
        await onAssessed();
      } catch (error) {
        dispatch({
          type: "EVALUATION_FAILED",
          error: error instanceof Error ? error.message : "Request failed. Try again.",
        });
      }
    }
  };

  const dataAttrs = getCheckpointDataAttributes(state, block.id);

  return (
    <section className={styles.block} aria-label={block.title} aria-busy={busy} {...dataAttrs}>
      <p className="tiny muted">
        {block.type.replaceAll("_", " ")} · {checkpoint.mastered ? "Mastered" : "Needs evidence"} ·{" "}
        {checkpoint.attempts} attempts
      </p>
      <h3>{block.title}</h3>
      <p>{block.prompt}</p>
      {"examples" in block && (
        <>
          <details>
            <summary>Public examples and input format</summary>
            {block.examples.map((example) => (
              <div key={example.name}>
                <h4>{example.name}</h4>
                <p>Input</p>
                <pre className={styles.code}>{example.stdin}</pre>
                <p>Expected output</p>
                <pre className={styles.code}>{example.expected}</pre>
              </div>
            ))}
          </details>
          <p className="tiny muted">
            Ctrl/⌘+Enter: run first public example. Ctrl/⌘+S: save. Escape, then Tab: leave the
            editor.
          </p>
          <CodeEditor
            value={source}
            onChange={(value) => dispatch({ type: "EDIT_SOURCE", source: value })}
            language={block.language}
            fontSize={14}
            light={false}
            onRun={() => void act("run")}
            onSave={() => void act("save")}
            readOnly={busy}
          />
        </>
      )}
      {block.type === "OUTPUT_PREDICTION" && (
        <>
          <pre className={styles.code}>{block.code}</pre>
          <label htmlFor={`${block.id}-answer`}>Predicted output</label>
          <textarea
            id={`${block.id}-answer`}
            rows={4}
            value={answer}
            maxLength={2000}
            disabled={busy}
            onChange={(e) => dispatch({ type: "EDIT_ANSWER", answer: e.target.value })}
          />
        </>
      )}
      {block.type === "KNOWLEDGE_CHECK" && (
        <fieldset disabled={busy}>
          <legend>{block.title}</legend>
          {block.options.map((option) => (
            <label className={styles.option} key={option}>
              <input
                type="radio"
                name={block.id}
                value={option}
                checked={answer === option}
                onChange={() => dispatch({ type: "EDIT_ANSWER", answer: option })}
              />
              {option}
            </label>
          ))}
        </fieldset>
      )}
      <div className={styles.controls}>
        <button
          type="button"
          className="button secondary"
          disabled={busy}
          onClick={() => void act("save")}
        >
          Save draft
        </button>
        {"examples" in block && (
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={() => void act("run")}
          >
            Run example
          </button>
        )}
        <button type="button" className="button" disabled={busy} onClick={() => void act("submit")}>
          {busy ? "Working…" : "Check checkpoint"}
        </button>
        <button
          type="button"
          className="button secondary"
          disabled={hint === 3}
          onClick={() => dispatch({ type: "NEXT_HINT" })}
        >
          Next hint ({hint}/3)
        </button>
      </div>
      {hint > 0 && (
        <ol>
          {block.hints.slice(0, hint).map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ol>
      )}
      <p role="status">
        {dirty ? "Unsaved changes. " : ""}
        {feedback}
      </p>
      {output && (
        <div>
          <h4>Example run · {output.status}</h4>
          <pre className={styles.code}>
            {output.stdout || output.compilerErrors || output.stderr || "(no output)"}
          </pre>
        </div>
      )}
      {evaluation && (
        <ul aria-label="Test outcomes">
          {evaluation.outcomes.map((outcome) => (
            <li key={outcome.name}>
              <strong>
                {outcome.passed ? "Pass" : "Fail"}: {outcome.name}
              </strong>{" "}
              · {outcome.status}
              {outcome.actual !== undefined && !outcome.passed && (
                <details>
                  <summary>Compare public output</summary>
                  <p>Expected</p>
                  <pre className={styles.code}>{outcome.expected}</pre>
                  <p>Actual / error</p>
                  <pre className={styles.code}>{outcome.actual || "(empty)"}</pre>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TutorPanel({ lessonId, blocks }: { lessonId: string; blocks: Assessed[] }) {
  const [blockId, setBlockId] = useState(blocks[0].id);
  const [question, setQuestion] = useState("");
  const [level, setLevel] = useState(1);
  const [useAI, setUseAI] = useState(false);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className={styles.block} aria-label="Optional learning coach">
      <h3>Optional learning coach</h3>
      <p>
        Uses your saved checkpoint code. Save recent edits first. Approved hints work without AI.
      </p>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          setBusy(true);
          try {
            const result = await request<{ message: string; provider: string }>(
              "/api/learning/interactive/tutor",
              { lessonId, blockId, question, level, useAI },
            );
            setReply(`${result.provider}\n\n${result.message}`);
            setLevel((l) => Math.min(3, l + 1));
          } catch (error) {
            setReply(
              `${error instanceof Error ? error.message : "Tutor unavailable."}\n\n${blocks.find((b) => b.id === blockId)!.hints[level - 1]}`,
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Checkpoint
          <select
            value={blockId}
            onChange={(e) => {
              setBlockId(e.target.value);
              setLevel(1);
            }}
          >
            {blocks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Your question
          <textarea
            value={question}
            maxLength={1000}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </label>
        <label className={styles.option}>
          <input type="checkbox" checked={useAI} onChange={(e) => setUseAI(e.target.checked)} />
          Use AI to select a hint (sends saved code and question to the configured provider)
        </label>
        <button className="button secondary" disabled={busy}>
          {busy ? "Choosing a hint…" : `Ask for hint ${level}`}
        </button>
      </form>
      <p className={styles.reply} role="status">
        {reply}
      </p>
    </section>
  );
}

export function InteractivePlayer({
  lessonId,
  initial,
}: {
  lessonId: string;
  initial: LessonState;
}) {
  const [state, setState] = useState(initial);
  const assessed = state.lesson.blocks.filter((b): b is Assessed => "exerciseId" in b);
  const required = assessed.filter((b) => b.required);
  const mastered = required.filter(
    (b) => state.checkpoints.find((c) => c.blockId === b.id)?.mastered,
  ).length;
  return (
    <section className={styles.engine} aria-label="Interactive learning lesson">
      <h2>{state.lesson.title}</h2>
      {state.preview && (
        <p role="note">
          <strong>Unpublished preview.</strong> These attempts do not earn XP or count toward course
          completion.
        </p>
      )}
      <p role="status">
        {mastered}/{required.length} checkpoints mastered.{" "}
        {mastered === required.length
          ? "You have demonstrated the interactive skills. Complete the lesson once its other requirements are met."
          : "Pass each checkpoint to demonstrate mastery. Running code and viewing hints do not earn credit."}
      </p>
      <progress aria-label="Checkpoint mastery" value={mastered} max={required.length} />
      {state.lesson.blocks.map((block) => {
        if (block.type === "CONCEPT")
          return (
            <section className={styles.block} key={block.id}>
              <h3>{block.title}</h3>
              <p>{block.text}</p>
              {block.narration && (
                <p className="tiny muted">
                  Narration not recorded · the full concept is available above.
                </p>
              )}
            </section>
          );
        if (block.type === "CODE_TRACE") return <TracePlayer key={block.id} block={block} />;
        if (block.type === "VISUAL_SIMULATION")
          return <SimulationPlayer key={block.id} block={block} />;
        if ("exerciseId" in block)
          return (
            <CheckpointPlayer
              key={`${state.lesson.version}-${block.id}`}
              block={block}
              checkpoint={state.checkpoints.find((c) => c.blockId === block.id)!}
              lessonId={lessonId}
              version={state.lesson.version}
              onAssessed={async () =>
                setState(
                  await request<LessonState>(
                    `/api/learning/interactive?lessonId=${encodeURIComponent(lessonId)}`,
                  ),
                )
              }
            />
          );
        if (block.type === "AI_TUTOR_PANEL")
          return <TutorPanel key={block.id} lessonId={lessonId} blocks={assessed} />;
        return (
          <section className={styles.block} key={block.id}>
            <h3>{block.title}</h3>
            <p>{block.description}</p>
            <p>This activity type is not supported yet and awards no credit.</p>
          </section>
        );
      })}
    </section>
  );
}
