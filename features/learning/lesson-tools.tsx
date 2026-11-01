"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAction } from "@/hooks/use-action";
import { Button } from "@/components/ui/button";
import type { CourseAnswer } from "@/lib/course-assessment";
export function QuizPlayer({
  quiz,
}: {
  quiz: {
    id: string;
    questions: { id: string; prompt: string; options: string[]; kind?: string }[];
  };
}) {
  const [answers, setAnswers] = useState<CourseAnswer[]>([]);
  const [result, setResult] = useState<{
    percent: number;
    passed: boolean;
    questions: { correct: number; explanation: string }[];
  } | null>(null);
  const { run, pending, error } = useAction();
  const router = useRouter();
  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run<typeof result>("quiz", { quizId: quiz.id, answers }, (r) => {
            setResult(r);
            router.refresh();
          });
        }}
      >
        {quiz.questions.map((q, i) => (
          <fieldset key={q.id} style={{ border: 0, padding: 0, margin: "10px 0 20px" }}>
            <legend className="question-text">
              {i + 1}. {q.prompt}
            </legend>
            {!q.options.length && (
              <label>
                Your answer
                <input
                  required
                  type={q.kind === "NUMERIC" ? "number" : "text"}
                  step="any"
                  value={String(answers[i] ?? "")}
                  onChange={(e) => {
                    setAnswers((a) => {
                      const next = [...a];
                      next[i] = e.target.value;
                      return next;
                    });
                    setResult(null);
                  }}
                />
              </label>
            )}
            {q.options.map((o, n) => (
              <label className="question-option" key={n}>
                <input
                  type={q.kind === "MSQ" ? "checkbox" : "radio"}
                  name={q.id}
                  checked={
                    q.kind === "MSQ"
                      ? Array.isArray(answers[i]) && (answers[i] as number[]).includes(n)
                      : answers[i] === n
                  }
                  required={q.kind !== "MSQ"}
                  onChange={() => {
                    setAnswers((a) => {
                      const next = [...a];
                      const selected = Array.isArray(a[i]) ? (a[i] as number[]) : [];
                      next[i] =
                        q.kind === "MSQ"
                          ? selected.includes(n)
                            ? selected.filter((x) => x !== n)
                            : [...selected, n]
                          : n;
                      return next;
                    });
                    setResult(null);
                  }}
                />
                {o}
              </label>
            ))}
          </fieldset>
        ))}
        <Button disabled={pending}>Submit knowledge check</Button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
      {result && (
        <div className="explanation">
          <h3>
            {Math.round(result.percent)}% ·{" "}
            {result.passed ? "Checkpoint passed" : "Keep practicing"}
          </h3>
          {result.questions.map((q, i) => (
            <p key={i}>
              {i + 1}. {q.explanation}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
export function LessonNotes({
  lessonId,
  initial,
  bookmarked,
}: {
  lessonId: string;
  initial: string;
  bookmarked: boolean;
}) {
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(bookmarked);
  const { run, pending, error, message } = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("note", { lessonId, text, bookmarked: saved });
      }}
    >
      <label>
        Your private notes
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What clicked? What do you want to revisit?"
        />
      </label>
      <label className="checkbox-label">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        Bookmark this lesson
      </label>
      <div>
        <Button variant="secondary" disabled={pending}>
          Save notes
        </Button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="success">
          {message}
        </p>
      )}
    </form>
  );
}
