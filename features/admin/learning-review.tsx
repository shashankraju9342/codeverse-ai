"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAction } from "@/hooks/use-action";
import { Button } from "@/components/ui/button";
export function LearningReview({ id, project = false }: { id: string; project?: boolean }) {
  const [feedback, setFeedback] = useState("");
  const { run, pending, error } = useAction();
  const router = useRouter();
  return (
    <div className="stack">
      <label>
        Specific feedback against the rubric
        <textarea
          minLength={20}
          maxLength={5000}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
        />
      </label>
      <div className="row wrap">
        {[true, false].map((passed) => (
          <Button
            key={String(passed)}
            type="button"
            disabled={pending || feedback.trim().length < 20}
            onClick={() =>
              void run(
                project ? "admin-project" : "admin-exercise-review",
                { id, feedback, ...(project ? { approved: passed } : { passed }) },
                () => router.refresh(),
              )
            }
          >
            {passed ? "Approve" : "Request revision"}
          </Button>
        ))}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
export function TypedQuizEditor({ lessonId, initial }: { lessonId: string; initial: unknown }) {
  const [json, setJson] = useState(
    JSON.stringify(
      initial,
      (key, value) => (key === "answerKey" && value === null ? undefined : value),
      2,
    ),
  );
  const [parseError, setParseError] = useState("");
  const { run, pending, error, message } = useAction();
  const router = useRouter();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setParseError("");
        try {
          const data = JSON.parse(json);
          void run("admin-quiz", { ...data, lessonId }, () => router.refresh());
        } catch {
          setParseError("Enter valid JSON.");
        }
      }}
    >
      <p>
        Typed assessments use validated JSON. kind is MCQ, MSQ, TRUE_FALSE, OUTPUT, DEBUG, SHORT or
        NUMERIC. MSQ answerKey is an array of option indices; text keys are accepted strings;
        numeric keys contain value and tolerance. Saving requires a new publication review.
      </p>
      <label>
        Assessment JSON
        <textarea rows={20} value={json} onChange={(event) => setJson(event.target.value)} />
      </label>
      <Button disabled={pending}>Save typed assessment</Button>
      {(parseError || error) && (
        <p role="alert" className="error">
          {parseError || error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </form>
  );
}
