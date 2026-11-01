"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
type EditableQuestion = {
  topicId: string;
  type: string;
  text: string;
  options: string[];
  correctOptions: number[];
  numericAnswer: number | null;
  numericTolerance: number;
  explanation: string;
  marks: number;
  negativeMarks: number;
  difficulty: string;
  sourceLabel: string;
  sourceName: string;
  sourceUrl: string | null;
  year: number | null;
  paperSet: string | null;
  questionNumber: number | null;
};
export function QuestionEditor({
  id,
  initial,
  topics,
}: {
  id: string;
  initial: EditableQuestion;
  topics: { id: string; name: string }[];
}) {
  const [q, setQ] = useState(initial);
  const { run, pending, error, message } = useAction();
  const router = useRouter();
  const change = (key: keyof EditableQuestion, value: unknown) =>
    setQ((prev) => ({ ...prev, [key]: value }));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("admin-question-save", { id, question: { ...q, status: "REVIEW" } }, () =>
          router.refresh(),
        );
      }}
    >
      <div className="field-row">
        <label>
          Topic
          <select value={q.topicId} onChange={(e) => change("topicId", e.target.value)}>
            {topics.map((t) => (
              <option value={t.id} key={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Question type
          <select
            value={q.type}
            onChange={(e) => {
              const type = e.target.value;
              setQ({ ...q, type, negativeMarks: type === "MCQ" ? q.marks / 3 : 0 });
            }}
          >
            {["MCQ", "MSQ", "NAT"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Question
        <textarea
          value={q.text}
          onChange={(e) => change("text", e.target.value)}
          required
          minLength={15}
        />
      </label>
      {q.type === "NAT" ? (
        <div className="field-row">
          <label>
            Numeric answer
            <input
              type="number"
              step="any"
              value={q.numericAnswer ?? ""}
              required
              onChange={(e) =>
                change("numericAnswer", e.target.value === "" ? null : Number(e.target.value))
              }
            />
          </label>
          <label>
            Absolute tolerance
            <input
              type="number"
              step="any"
              min={0}
              value={q.numericTolerance}
              onChange={(e) => change("numericTolerance", Number(e.target.value))}
            />
          </label>
        </div>
      ) : (
        <>
          <label>
            Options (one per line)
            <textarea
              value={q.options.join("\n")}
              onChange={(e) => change("options", e.target.value.split("\n"))}
            />
          </label>
          <label>
            Correct option indexes, starting at 0 (comma separated)
            <input
              value={q.correctOptions.join(",")}
              onChange={(e) =>
                change(
                  "correctOptions",
                  e.target.value
                    .split(",")
                    .filter((x) => x.trim())
                    .map(Number),
                )
              }
            />
          </label>
        </>
      )}
      <label>
        Explanation
        <textarea
          value={q.explanation}
          onChange={(e) => change("explanation", e.target.value)}
          minLength={10}
          required
        />
      </label>
      <div className="field-row">
        <label>
          Marks
          <input
            type="number"
            min={1}
            max={2}
            value={q.marks}
            onChange={(e) => change("marks", Number(e.target.value))}
          />
        </label>
        <label>
          Wrong-answer penalty
          <input
            type="number"
            min={0}
            max={2}
            step="any"
            value={q.negativeMarks}
            onChange={(e) => change("negativeMarks", Number(e.target.value))}
            disabled={q.type !== "MCQ"}
          />
        </label>
      </div>
      <div className="field-row">
        <label>
          Source label
          <select value={q.sourceLabel} onChange={(e) => change("sourceLabel", e.target.value)}>
            {["PRACTICE", "SAMPLE", "DEMO", "OFFICIAL"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Difficulty
          <select value={q.difficulty} onChange={(e) => change("difficulty", e.target.value)}>
            {["Easy", "Medium", "Hard"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Source name
        <input
          value={q.sourceName}
          onChange={(e) => change("sourceName", e.target.value)}
          required
        />
      </label>
      <label>
        Source URL
        <input
          type="url"
          value={q.sourceUrl ?? ""}
          onChange={(e) => change("sourceUrl", e.target.value)}
        />
      </label>
      <div className="field-row">
        <label>
          Year
          <input
            type="number"
            min={1990}
            max={2100}
            value={q.year ?? ""}
            onChange={(e) => change("year", e.target.value ? Number(e.target.value) : null)}
          />
        </label>
        <label>
          Paper set
          <input
            value={q.paperSet ?? ""}
            onChange={(e) => change("paperSet", e.target.value || null)}
          />
        </label>
      </div>
      <label>
        Question number
        <input
          type="number"
          min={1}
          value={q.questionNumber ?? ""}
          onChange={(e) => change("questionNumber", e.target.value ? Number(e.target.value) : null)}
        />
      </label>
      <p className="tiny muted">
        Saving returns this question to REVIEW. Completed test snapshots remain unchanged. Re-verify
        it before future practice or test use.
      </p>
      <div>
        <Button disabled={pending}>Save for review</Button>
      </div>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}
    </form>
  );
}
type QuizQuestion = { prompt: string; options: string[]; correct: number; explanation: string };
export function QuizEditor({
  lessonId,
  initial,
}: {
  lessonId: string;
  initial: { passPercent: number; questions: QuizQuestion[] } | null;
}) {
  const [questions, setQuestions] = useState<QuizQuestion[]>(
    initial?.questions ?? [{ prompt: "", options: ["", ""], correct: 0, explanation: "" }],
  );
  const [pass, setPass] = useState(initial?.passPercent ?? 70);
  const { run, pending, error, message } = useAction();
  const router = useRouter();
  const update = (i: number, key: keyof QuizQuestion, value: unknown) =>
    setQuestions((qs) => qs.map((q, n) => (n === i ? { ...q, [key]: value } : q)));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("admin-quiz", { lessonId, passPercent: pass, questions }, () => router.refresh());
      }}
    >
      <label>
        Pass percentage
        <input
          type="number"
          min={1}
          max={100}
          value={pass}
          onChange={(e) => setPass(Number(e.target.value))}
        />
      </label>
      {questions.map((q, i) => (
        <fieldset className="card" key={i}>
          <legend>Question {i + 1}</legend>
          <label>
            Prompt
            <input
              required
              minLength={5}
              value={q.prompt}
              onChange={(e) => update(i, "prompt", e.target.value)}
            />
          </label>
          <label>
            Options, one per line
            <textarea
              value={q.options.join("\n")}
              onChange={(e) => update(i, "options", e.target.value.split("\n"))}
            />
          </label>
          <label>
            Correct option index (starting at 0)
            <input
              type="number"
              min={0}
              max={q.options.length - 1}
              value={q.correct}
              onChange={(e) => update(i, "correct", Number(e.target.value))}
            />
          </label>
          <label>
            Explanation
            <textarea
              required
              minLength={10}
              value={q.explanation}
              onChange={(e) => update(i, "explanation", e.target.value)}
            />
          </label>
          {questions.length > 1 && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setQuestions((qs) => qs.filter((_, n) => n !== i))}
            >
              Remove question
            </Button>
          )}
        </fieldset>
      ))}
      <div className="row wrap">
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            setQuestions((qs) => [
              ...qs,
              { prompt: "", options: ["", ""], correct: 0, explanation: "" },
            ])
          }
        >
          Add question
        </Button>
        <Button disabled={pending}>Save quiz</Button>
      </div>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}
    </form>
  );
}
