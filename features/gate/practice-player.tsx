"use client";
import { requestId as createRequestId } from "@/lib/request-id";
import { MathText } from "@/components/math-text";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Bookmark, Flag, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, Progress } from "@/components/ui";
import { useAction, api } from "@/hooks/use-action";
import type { Answer } from "@/lib/gate";
export type PublicQuestion = {
  id: string;
  text: string;
  type: "MCQ" | "MSQ" | "NAT";
  options: string[];
  marks: number;
  negativeMarks: number;
  topic: string;
  subject: string;
  sourceLabel: string;
  difficulty: string;
  reason?: string;
  sourceName?: string;
  sourceUrl?: string | null;
  year?: number | null;
  paperSet?: string | null;
  questionNumber?: number | null;
};
export function AnswerInput({
  q,
  answer,
  onChange,
  disabled = false,
}: {
  q: PublicQuestion;
  answer: Answer;
  onChange: (a: Answer) => void;
  disabled?: boolean;
}) {
  return q.type === "NAT" ? (
    <label>
      Numerical answer
      <input
        aria-label="Numerical answer"
        type="number"
        step="any"
        disabled={disabled}
        value={typeof answer === "number" ? answer : ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      />
    </label>
  ) : (
    <fieldset style={{ border: 0, padding: 0 }}>
      <legend className="tiny muted">
        {q.type === "MSQ"
          ? "Select every correct option. No partial credit."
          : "Select one answer."}
      </legend>
      {q.options.map((option, i) => (
        <label className="question-option" key={i}>
          <input
            type={q.type === "MCQ" ? "radio" : "checkbox"}
            name={q.id}
            disabled={disabled}
            checked={Array.isArray(answer) && answer.includes(i)}
            onChange={() =>
              onChange(
                q.type === "MCQ"
                  ? [i]
                  : Array.isArray(answer)
                    ? answer.includes(i)
                      ? answer.filter((x) => x !== i)
                      : [...answer, i]
                    : [i],
              )
            }
          />
          <span>
            <b className="muted" style={{ marginRight: 10 }}>
              {String.fromCharCode(65 + i)}.
            </b>
            <MathText text={option} />
          </span>
        </label>
      ))}
    </fieldset>
  );
}
export function PracticePlayer({
  questions,
  bookmarks = [],
  session = false,
}: {
  questions: PublicQuestion[];
  bookmarks?: string[];
  session?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<Answer>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [results, setResults] = useState<
    Record<
      string,
      {
        correct: boolean;
        marks: number;
        explanation: string;
        correctOptions: number[];
        numericAnswer: number | null;
        timeSeconds: number;
        answer: Answer;
      }
    >
  >({});
  const [saved, setSaved] = useState(bookmarks);
  const { run, pending, error } = useAction();
  const [notice, setNotice] = useState("");
  const started = useRef(0);
  const spent = useRef<Record<string, number>>({});
  const requestId = useRef("");
  const q = questions[index];
  const result = results[q.id];
  useEffect(() => {
    started.current = Date.now();
  }, []);
  const navigate = (n: number) => {
    spent.current[q.id] =
      (spent.current[q.id] ?? 0) + Math.max(0, Math.round((Date.now() - started.current) / 1000));
    setIndex(n);
    setAnswers((prev) => ({ ...prev, [q.id]: answer }));
    setAnswer(answers[questions[n].id] ?? null);
    setNotice("");
    started.current = Date.now();
    requestId.current = "";
  };
  return (
    <div className="practice-layout">
      <Card>
        <div className="row between wrap">
          <div className="row wrap">
            <Badge tone="violet">{q.type}</Badge>
            <Badge>{q.sourceLabel}</Badge>
            <span className="tiny muted">
              {q.marks} mark{q.marks > 1 ? "s" : ""} ·{" "}
              {q.type === "MCQ"
                ? `−${q.negativeMarks.toFixed(2)} if incorrect`
                : "No negative marking"}
            </span>
          </div>
          <span className="tiny muted">
            {index + 1} / {questions.length}
          </span>
        </div>
        <p className="tiny accent" style={{ marginTop: 20 }}>
          {q.subject} / {q.topic}
        </p>
        <h2 className="question-text">
          {q.reason && (
            <span className="tiny accent" style={{ display: "block", marginBottom: 12 }}>
              Why this question: {q.reason}
            </span>
          )}
          <MathText text={q.text} />
        </h2>
        <p className="tiny muted">
          {q.sourceName ?? "Codeverse original practice"}
          {q.year ? ` · ${q.year}` : ""}
          {q.paperSet ? ` · ${q.paperSet}` : ""}
          {q.questionNumber ? ` · Q${q.questionNumber}` : ""} · {q.difficulty}
          {q.sourceUrl && (
            <>
              {" "}
              ·{" "}
              <a href={q.sourceUrl} target="_blank" rel="noreferrer">
                Source
              </a>
            </>
          )}
        </p>
        <AnswerInput
          key={q.id}
          q={q}
          answer={answer}
          onChange={setAnswer}
          disabled={!!result || pending}
        />
        {!result && (
          <Button
            style={{ marginTop: 20 }}
            disabled={pending || answer === null || (Array.isArray(answer) && answer.length === 0)}
            onClick={() => {
              if (!requestId.current) requestId.current = createRequestId();
              run<{
                correct: boolean;
                marks: number;
                explanation: string;
                correctOptions: number[];
                numericAnswer: number | null;
                timeSeconds: number;
                answer: Answer;
              }>(
                "gate-answer",
                {
                  questionId: q.id,
                  answer,
                  timeSeconds: Math.min(
                    10800,
                    (spent.current[q.id] ?? 0) +
                      Math.max(0, Math.round((Date.now() - started.current) / 1000)),
                  ),
                  requestId: requestId.current,
                },
                (r) => {
                  setResults((prev) => ({ ...prev, [q.id]: r }));
                  setAnswer(r.answer);
                },
              );
            }}
          >
            Check my answer
          </Button>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {result && (
          <div className={`explanation ${result.correct ? "correct" : ""}`} role="status">
            <div className="row">
              <CheckCircle2 size={18} />
              <b>{result.correct ? "You’ve got it." : "A useful mistake to learn from."}</b>
            </div>
            <p>
              Correct answer:{" "}
              {q.type === "NAT"
                ? result.numericAnswer
                : result.correctOptions.map((n) => String.fromCharCode(65 + n)).join(", ")}
            </p>
            <p>
              <MathText text={result.explanation} />
            </p>
            <p className="tiny">
              {result.marks.toFixed(2)} marks · {result.timeSeconds}s
            </p>
            <Link href={`/ai-tutor?context=${encodeURIComponent(q.topic)}`} className="text-link">
              Explore this concept with the tutor
            </Link>
          </div>
        )}
        <div className="lesson-actions">
          <Button
            variant="secondary"
            disabled={pending || index === 0}
            onClick={() => navigate(index - 1)}
          >
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={pending || index === questions.length - 1}
            onClick={() => navigate(index + 1)}
          >
            Next question
          </Button>
        </div>
      </Card>
      <div className="stack" style={{ alignContent: "start" }}>
        <Card>
          <h3>{session ? "Your practice session" : "Practice deliberately"}</h3>
          <p className="tiny">
            Read carefully. Work through the steps. Review the explanation before moving on.
          </p>
          <Progress value={(Object.keys(results).length / questions.length) * 100} />
          <p className="tiny" style={{ marginTop: 12 }}>
            {Object.keys(results).length} answered ·{" "}
            {Object.values(results).filter((r) => r.correct).length} correct
          </p>
          {Object.keys(results).length === questions.length && (
            <div className="success-panel">
              <b>Session complete</b>
              <p className="tiny" style={{ marginTop: 8 }}>
                Your mastery and revision schedule are updated.
              </p>
              <Link className="text-link" href="/gate/analytics">
                Review your progress
              </Link>
            </div>
          )}
        </Card>
        <Card>
          <div className="stack">
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  const next = !saved.includes(q.id);
                  await api("bookmark", { questionId: q.id, saved: next });
                  setSaved((s) => (next ? [...s, q.id] : s.filter((x) => x !== q.id)));
                  setNotice(next ? "Saved to your bookmarks" : "Bookmark removed");
                } catch (e) {
                  setNotice(e instanceof Error ? e.message : "Unable to save");
                }
              }}
            >
              <Bookmark size={15} />
              {saved.includes(q.id) ? "Bookmarked" : "Bookmark question"}
            </Button>
            <Button
              variant="ghost"
              onClick={async () => {
                const reason = window.prompt(
                  "What should we review about this question? (At least 10 characters)",
                );
                if (reason) {
                  try {
                    await api("report", { questionId: q.id, reason });
                    setNotice("Report sent for administrator review.");
                  } catch (e) {
                    setNotice(e instanceof Error ? e.message : "Unable to report");
                  }
                }
              }}
            >
              <Flag size={15} />
              Report a problem
            </Button>
            {notice && (
              <p className="tiny" role="status">
                {notice}
              </p>
            )}
          </div>
        </Card>
        <p className="tiny muted">
          Source labels distinguish demo content from authorized PYQs. No official exam affiliation.
          Repeated correct answers do not earn extra XP.
        </p>
      </div>
    </div>
  );
}
