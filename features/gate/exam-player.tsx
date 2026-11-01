"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Clock, Flag } from "lucide-react";
import { AnswerInput, type PublicQuestion } from "./practice-player";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui";
import { MathText } from "@/components/math-text";
import { api } from "@/hooks/use-action";
import { hasAnswer } from "@/lib/gate";
import type { TestAnswers } from "@/server/gate";
export function StartTest({ testId }: { testId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <Button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await api<{ id: string }>("test-start", { testId });
            router.push(`/gate/mock-tests/${r.id}`);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Unable to start");
            setBusy(false);
          }
        }}
      >
        {busy ? "Preparing…" : "Start or resume test"}
      </Button>
      {error && <p className="error">{error}</p>}
    </>
  );
}
type Draft = { answers: TestAnswers; review: string[]; visited: string[]; index: number };
export function ExamPlayer({
  id,
  title,
  questions,
  initialAnswers,
  initialReview,
  initialVisited,
  initialVersion,
  expiresAt,
  serverNow,
}: {
  id: string;
  title: string;
  questions: PublicQuestion[];
  initialAnswers: TestAnswers;
  initialReview: string[];
  initialVisited: string[];
  initialVersion: number;
  expiresAt: string;
  serverNow: number;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>({
    answers: initialAnswers,
    review: initialReview,
    visited: [...new Set([...initialVisited, questions[0].id])],
    index: 0,
  });
  const latest = useRef(draft);
  const version = useRef(initialVersion);
  const generation = useRef(0);
  const savedGeneration = useRef(-1);
  const started = useRef(0);
  const navigating = useRef(false);
  const baseTime = useRef(initialAnswers[questions[0].id]?.timeSeconds ?? 0);
  const clock = useRef({ server: serverNow, local: 0 });
  const queue = useRef<Promise<void>>(Promise.resolve());
  const submitted = useRef(false);
  const autoAttempted = useRef(false);
  const locked = useRef(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Restored saved answers");
  const [confirm, setConfirm] = useState(false);
  const [conflict, setConflict] = useState(false);
  const q = questions[draft.index];
  const update = useCallback((value: Draft) => {
    latest.current = value;
    generation.current++;
    setDraft(value);
    setStatus("Unsaved changes");
  }, []);
  const capture = useCallback(() => {
    const d = latest.current;
    const qid = questions[d.index].id;
    return {
      ...d,
      answers: {
        ...d.answers,
        [qid]: {
          answer: d.answers[qid]?.answer ?? null,
          timeSeconds: Math.min(
            10800,
            baseTime.current +
              Math.max(0, Math.round((performance.now() - started.current) / 1000)),
          ),
        },
      },
    };
  }, [questions]);
  const save = useCallback(
    async (value: Draft) => {
      const revision = generation.current;
      const next = queue.current
        .catch(() => {})
        .then(async () => {
          if (locked.current)
            throw new Error(
              "This attempt changed in another tab. Reload to restore the latest saved answers.",
            );
          try {
            const response = await api<{ version: number; serverNow: number }>("test-save", {
              id,
              answers: value.answers,
              reviewIds: value.review,
              visitedIds: value.visited,
              version: version.current,
            });
            version.current = response.version;
            clock.current = { server: response.serverNow, local: performance.now() };
            savedGeneration.current = revision;
            setStatus(
              revision === generation.current ? "All answers saved" : "Saving newer changes…",
            );
            setError("");
          } catch (e) {
            const message = e instanceof Error ? e.message : "Save failed. Retry when connected.";
            if (message.includes("another tab")) {
              locked.current = true;
              setConflict(true);
            }
            setStatus("Not saved — retry or reload");
            setError(message);
            throw e;
          }
        });
      queue.current = next;
      return next;
    },
    [id],
  );
  const submit = useCallback(
    async (expired = false) => {
      if (submitted.current || locked.current) return;
      submitted.current = true;
      setBusy(true);
      setError("");
      try {
        if (!expired) {
          try {
            await save(capture());
          } catch (e) {
            if (
              locked.current ||
              clock.current.server + performance.now() - clock.current.local <
                new Date(expiresAt).getTime()
            )
              throw e;
          }
        }
        await queue.current.catch(() => {});
        await api("test-submit", { id });
        router.replace(`/gate/results/${id}`);
        router.refresh();
      } catch (e) {
        submitted.current = false;
        setBusy(false);
        setError(e instanceof Error ? e.message : "Submission failed. Retry.");
      }
    },
    [capture, expiresAt, id, router, save],
  );
  useEffect(() => {
    started.current = performance.now();
    clock.current.local = performance.now();
    const tick = () => {
      const seconds = Math.max(
        0,
        Math.ceil(
          (new Date(expiresAt).getTime() -
            (clock.current.server + performance.now() - clock.current.local)) /
            1000,
        ),
      );
      setRemaining(seconds);
      if (seconds === 0 && !autoAttempted.current) {
        autoAttempted.current = true;
        void submit(true);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [expiresAt, submit]);
  useEffect(() => {
    if (submitted.current || locked.current || busy) return;
    const timer = setTimeout(() => {
      if (!navigating.current) void save(capture()).catch(() => {});
    }, 500);
    return () => clearTimeout(timer);
  }, [draft, capture, save, busy]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!submitted.current && !locked.current && !navigating.current)
        void save(capture()).catch(() => {});
    }, 10000);
    return () => clearInterval(timer);
  }, [capture, save]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (generation.current > savedGeneration.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);
  const move = async (n: number, mark = false) => {
    if (busy || remaining === 0 || conflict) return;
    navigating.current = true;
    setBusy(true);
    const data = capture();
    if (mark) data.review = [...new Set([...data.review, q.id])];
    data.visited = [...new Set([...data.visited, questions[n].id])];
    try {
      await save(data);
      const next = { ...data, index: n };
      latest.current = next;
      setDraft(next);
      baseTime.current = data.answers[questions[n].id]?.timeSeconds ?? 0;
      started.current = performance.now();
    } catch {
    } finally {
      navigating.current = false;
      setBusy(false);
    }
  };
  const answered = questions.filter((q) => hasAnswer(draft.answers[q.id]?.answer)).length;
  const disabled = busy || remaining === 0 || conflict;
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">GATE CS · Timed practice</div>
          <h1>{title}</h1>
          <p>
            The server enforces your deadline. Marked answers are scored normally on submission.
          </p>
        </div>
        <div
          className={`row timer ${remaining !== null && remaining < 60 ? "error" : ""}`}
          role="timer"
          aria-label="Time remaining"
        >
          <Clock size={23} />
          {remaining === null
            ? "Starting…"
            : `${Math.floor(remaining / 60)
                .toString()
                .padStart(2, "0")}:${(remaining % 60).toString().padStart(2, "0")}`}
        </div>
      </div>
      <div className="exam-grid">
        <Card>
          <div className="row between">
            <Badge tone="violet">
              Question {draft.index + 1} · {q.type}
            </Badge>
            <Badge>
              {q.marks} marks ·{" "}
              {q.type === "MCQ" ? `−${q.negativeMarks.toFixed(2)} if wrong` : "No negative marks"}
            </Badge>
          </div>
          <p className="tiny muted" style={{ marginTop: 20 }}>
            {q.subject} · {q.topic} · {q.sourceLabel}
          </p>
          <h2 className="question-text">
            <MathText text={q.text} />
          </h2>
          <AnswerInput
            key={q.id}
            q={q}
            answer={draft.answers[q.id]?.answer ?? null}
            disabled={disabled}
            onChange={(answer) => {
              const data = capture();
              data.answers[q.id].answer = answer;
              update(data);
            }}
          />
          <div className="row wrap" style={{ marginTop: 24 }}>
            <Button
              variant="secondary"
              disabled={disabled || draft.index === 0}
              onClick={() => move(draft.index - 1)}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              disabled={disabled}
              onClick={() => {
                const data = capture();
                data.answers[q.id].answer = null;
                update(data);
              }}
            >
              Clear response
            </Button>
            <Button
              variant="secondary"
              disabled={disabled}
              onClick={() => move(Math.min(draft.index + 1, questions.length - 1), true)}
            >
              <Flag size={15} />
              Mark & next
            </Button>
            <Button
              disabled={disabled}
              onClick={() => move(Math.min(draft.index + 1, questions.length - 1))}
            >
              Save & next
            </Button>
          </div>
          {error && (
            <div role="alert">
              <p className="error">{error}</p>
              {conflict ? (
                <Button onClick={() => window.location.reload()}>Reload saved attempt</Button>
              ) : (
                <Button
                  disabled={busy}
                  onClick={() =>
                    remaining === 0 ? void submit(true) : void save(capture()).catch(() => {})
                  }
                >
                  {remaining === 0 ? "Retry submission" : "Retry save"}
                </Button>
              )}
            </div>
          )}
          <p className="tiny muted" role="status" style={{ marginTop: 20 }}>
            {status}
          </p>
        </Card>
        <Card className="exam-sticky">
          <h3>Question navigator</h3>
          <p className="tiny">
            {answered} answered · {draft.review.length} marked ·{" "}
            {questions.length - draft.visited.length} not visited
          </p>
          <div className="question-palette">
            {questions.map((item, n) => {
              const done = hasAnswer(draft.answers[item.id]?.answer);
              const visited = draft.visited.includes(item.id);
              const marked = draft.review.includes(item.id);
              return (
                <button
                  key={item.id}
                  aria-current={draft.index === n ? "step" : undefined}
                  aria-label={`Question ${n + 1}, ${done ? "answered" : visited ? "not answered" : "not visited"}${marked ? ", marked for review" : ""}`}
                  disabled={disabled}
                  className={`${done ? "answered" : visited ? "visited" : ""} ${marked ? "review" : ""} ${draft.index === n ? "current" : ""}`}
                  onClick={() => move(n)}
                >
                  {n + 1}
                  {marked && <span aria-hidden="true">⚑</span>}
                </button>
              );
            })}
          </div>
          <p className="tiny muted" style={{ marginTop: 15 }}>
            Gray: not visited · Amber: visited, unanswered · Green: answered · Flag/purple outline:
            review · White outline: current
          </p>
          {draft.review.includes(q.id) && (
            <Button
              variant="ghost"
              disabled={disabled}
              onClick={() =>
                update({
                  ...latest.current,
                  review: latest.current.review.filter((x) => x !== q.id),
                })
              }
            >
              Remove review mark
            </Button>
          )}
          <Button
            style={{ width: "100%", marginTop: 20 }}
            disabled={disabled}
            onClick={() => setConfirm(true)}
          >
            Finish test
          </Button>
          {confirm && (
            <div className="notice" style={{ marginTop: 15 }}>
              <b>Submit this attempt?</b>
              <p className="tiny">
                {questions.length - answered} unanswered · {draft.review.length} marked for review.
                Marked answers count. Submission is final.
              </p>
              <div className="stack">
                <Button disabled={disabled} onClick={() => submit()}>
                  Confirm submission
                </Button>
                <Button variant="ghost" disabled={busy} onClick={() => setConfirm(false)}>
                  Keep working
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
