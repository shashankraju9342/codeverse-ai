"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, useAction } from "@/hooks/use-action";
import { Button } from "@/components/ui/button";
import { CodeSample } from "@/components/code-sample";
import { requestId } from "@/lib/request-id";
import Link from "next/link";
export type PublicExercise = {
  id: string;
  title: string;
  kind: string;
  language: string;
  difficulty: string;
  topic: string;
  statement: string;
  starterCode: string;
  hints: string[];
  evaluationMode: string;
  required: boolean;
  latest: { source: string; answer: string; status: string; feedback: string } | null;
};
export function LessonVisit({ lessonId }: { lessonId: string }) {
  useEffect(() => {
    void api("lesson-visit", { lessonId }).catch(() => {
      /* Explicit saves still report errors. */
    });
  }, [lessonId]);
  return null;
}
export function ExercisePlayer({ exercise: e }: { exercise: PublicExercise }) {
  const [source, setSource] = useState(e.latest?.source ?? e.starterCode);
  const [answer, setAnswer] = useState(e.latest?.answer ?? "");
  const [feedback, setFeedback] = useState(e.latest?.feedback ?? "");
  const [status, setStatus] = useState(e.latest?.status ?? "");
  const [solution, setSolution] = useState<{
    explanation: string;
    referenceSolution: string;
  } | null>(null);
  const { run, pending, error } = useAction();
  const router = useRouter();
  function save(submit: boolean) {
    void run<{ status: string; feedback: string }>(
      "exercise",
      { exerciseId: e.id, source, answer, submit, requestId: requestId() },
      (r) => {
        setStatus(r.status);
        setFeedback(r.feedback);
        router.refresh();
      },
    );
  }
  return (
    <section className="card stack" aria-label={e.title}>
      <h3>{e.title}</h3>
      <p className="tiny muted">
        {e.difficulty} · {e.kind.replaceAll("_", " ")} · {e.topic} ·{" "}
        {e.required ? "Required" : "Optional coding challenge"}
      </p>
      <p>{e.statement}</p>
      {(e.starterCode || e.evaluationMode === "REVIEW") && (
        <label>
          Solution editor ({e.language})
          <textarea
            spellCheck={false}
            rows={9}
            value={source}
            maxLength={30000}
            onChange={(event) => setSource(event.target.value)}
          />
        </label>
      )}
      {e.evaluationMode !== "REVIEW" && (
        <label>
          Your response
          <input
            value={answer}
            maxLength={2000}
            onChange={(event) => setAnswer(event.target.value)}
          />
        </label>
      )}
      <details>
        <summary>Hints</summary>
        {e.hints.map((h) => (
          <p key={h}>{h}</p>
        ))}
      </details>
      <p className="tiny muted">
        Response checks compare the requested answer; code submissions require human review. Use the
        coding workspace for available practice runtimes. Practice output does not award a grade.
      </p>
      <div className="row wrap">
        <Link className="button secondary" href={`/practice?exercise=${encodeURIComponent(e.id)}`}>
          Open in coding workspace
        </Link>
        <Button type="button" variant="secondary" disabled={pending} onClick={() => save(false)}>
          Save draft
        </Button>
        <Button type="button" disabled={pending} onClick={() => save(true)}>
          {e.evaluationMode === "REVIEW" ? "Submit for review" : "Check response"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled
          title="An isolated execution service is required"
        >
          Run code unavailable
        </Button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {feedback && (
        <p role="status">
          {status.replaceAll("_", " ")}: {feedback}
        </p>
      )}
      {status === "PASSED" && (
        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          onClick={() =>
            void run<typeof solution>("exercise-solution", { exerciseId: e.id }, setSolution)
          }
        >
          Show reference solution
        </Button>
      )}
      {solution && (
        <div>
          <p>{solution.explanation}</p>
          <CodeSample language={e.language} code={solution.referenceSolution} />
        </div>
      )}
    </section>
  );
}
