"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import { useAction } from "@/hooks/use-action";
import { Button } from "@/components/ui/button";
export function CourseForm({
  categories,
  initial,
}: {
  categories: { id: string; name: string }[];
  initial?: {
    id: string;
    title: string;
    slug: string;
    subtitle: string;
    description: string;
    categoryId: string;
    level: string;
    durationMinutes: number;
    skills: string[];
    outcomes: string[];
    requirements: string[];
  };
}) {
  const { run, pending, error, message } = useAction();
  const router = useRouter();
  return (
    <form
      className="admin-form"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const body = {
          ...Object.fromEntries(f),
          ...(initial ? { id: initial.id } : {}),
          skills: String(f.get("skills")).split("\n").filter(Boolean),
          outcomes: String(f.get("outcomes")).split("\n").filter(Boolean),
          requirements: String(f.get("requirements")).split("\n").filter(Boolean),
        };
        run<{ id: string }>("admin-course", body, () => router.refresh());
      }}
    >
      <div className="field-row">
        <label>
          Title
          <input name="title" required minLength={5} defaultValue={initial?.title} />
        </label>
        <label>
          Slug
          <input name="slug" required pattern="[a-z0-9-]+" defaultValue={initial?.slug} />
        </label>
      </div>
      <label>
        Subtitle
        <input name="subtitle" required minLength={10} defaultValue={initial?.subtitle} />
      </label>
      <label>
        Description
        <textarea name="description" required minLength={30} defaultValue={initial?.description} />
      </label>
      <div className="field-row">
        <label>
          Category
          <select name="categoryId" defaultValue={initial?.categoryId}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Level
          <select name="level" defaultValue={initial?.level ?? "Beginner"}>
            {["Beginner", "Intermediate", "Advanced"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Duration in minutes
        <input
          name="durationMinutes"
          type="number"
          min={10}
          defaultValue={initial?.durationMinutes ?? 60}
        />
      </label>
      {[
        ["skills", "Skills"],
        ["outcomes", "Learning outcomes"],
        ["requirements", "Requirements"],
      ].map(([name, label]) => (
        <label key={name}>
          {label} (one per line)
          <textarea
            name={name}
            defaultValue={initial?.[name as "skills" | "outcomes" | "requirements"].join("\n")}
          />
        </label>
      ))}
      <Button disabled={pending}>Save course draft</Button>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}
    </form>
  );
}
export function ModuleForm({ courseId }: { courseId: string }) {
  const { run, pending, error } = useAction();
  const router = useRouter();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(
          "admin-module",
          { courseId, ...Object.fromEntries(new FormData(e.currentTarget)) },
          () => router.refresh(),
        );
      }}
    >
      <label>
        New module title
        <input name="title" required minLength={3} />
      </label>
      <label>
        Position (unique within course)
        <input type="number" name="position" min={0} required />
      </label>
      <Button variant="secondary" disabled={pending}>
        Add module
      </Button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
export function LessonForm({
  moduleId,
  initial,
}: {
  moduleId: string;
  initial?: {
    id: string;
    title: string;
    content: string;
    position: number;
    durationMinutes: number;
    type: string;
  };
}) {
  const { run, pending, error, message } = useAction();
  const router = useRouter();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(
          "admin-lesson",
          {
            moduleId,
            ...(initial ? { id: initial.id } : {}),
            ...Object.fromEntries(new FormData(e.currentTarget)),
          },
          () => router.refresh(),
        );
      }}
    >
      <label>
        Lesson title
        <input name="title" defaultValue={initial?.title} required minLength={3} />
      </label>
      <div className="field-row">
        <label>
          Position
          <input name="position" type="number" min={0} defaultValue={initial?.position} required />
        </label>
        <label>
          Minutes
          <input
            name="durationMinutes"
            type="number"
            min={1}
            defaultValue={initial?.durationMinutes ?? 10}
          />
        </label>
      </div>
      <label>
        Type
        <select name="type" defaultValue={initial?.type ?? "ARTICLE"}>
          <option>ARTICLE</option>
          <option>RESOURCE</option>
        </select>
      </label>
      <label>
        Content (plain paragraphs and fenced code)
        <textarea
          name="content"
          required
          minLength={20}
          defaultValue={initial?.content}
          style={{ minHeight: 250 }}
        />
      </label>
      <Button disabled={pending}>Save lesson</Button>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}
    </form>
  );
}
type ImportResult = { index: number; valid: boolean; error: string | null };
export function QuestionImport({ topics }: { topics: { id: string; name: string }[] }) {
  const [source, setSource] = useState("");
  const [format, setFormat] = useState("json");
  const [rows, setRows] = useState<unknown[]>([]);
  const [preview, setPreview] = useState<ImportResult[] | null>(null);
  const [parseError, setParseError] = useState("");
  const { run, pending, error, message } = useAction();
  const router = useRouter();
  const example = JSON.stringify(
    [
      {
        topicId: topics[0]?.id,
        type: "MCQ",
        text: "Replace this with your authorized question text.",
        options: ["Option A", "Option B", "Option C", "Option D"],
        correctOptions: [0],
        numericAnswer: null,
        numericTolerance: 0,
        explanation: "Explain the correct reasoning here.",
        marks: 1,
        negativeMarks: 1 / 3,
        difficulty: "Medium",
        sourceLabel: "PRACTICE",
        sourceName: "Your original curriculum",
        status: "DRAFT",
      },
    ],
    null,
    2,
  );
  return (
    <div className="stack">
      <p className="tiny">
        Import only original or authorized material. Official questions require source URL, year,
        paper set and question number. New records never silently overwrite existing questions.
      </p>
      <div className="row wrap">
        <a
          className="button secondary small"
          download="codeverse-question-template.json"
          href={`data:application/json;charset=utf-8,${encodeURIComponent(example)}`}
        >
          Download JSON template
        </a>
        <a
          className="button secondary small"
          download="codeverse-question-template.csv"
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(Papa.unparse(JSON.parse(example).map((r: Record<string, unknown>) => ({ ...r, options: JSON.stringify(r.options), correctOptions: JSON.stringify(r.correctOptions) }))))}`}
        >
          Download CSV template
        </a>
      </div>
      <label>
        Format
        <select
          value={format}
          onChange={(e) => {
            setFormat(e.target.value);
            setPreview(null);
          }}
        >
          <option value="json">JSON array</option>
          <option value="csv">CSV (options and correctOptions as JSON arrays)</option>
        </select>
      </label>
      <label>
        Question data
        <textarea
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setPreview(null);
          }}
          style={{ minHeight: 280, fontFamily: "monospace", fontSize: 13 }}
          placeholder={example}
        />
      </label>
      <details>
        <summary className="tiny accent">Available topic IDs</summary>
        {topics.map((t) => (
          <p className="tiny" key={t.id}>
            {t.id} — {t.name}
          </p>
        ))}
      </details>
      <Button
        disabled={pending}
        variant="secondary"
        onClick={() => {
          setParseError("");
          setPreview(null);
          try {
            let parsed: unknown[];
            if (format === "json") parsed = JSON.parse(source);
            else {
              const result = Papa.parse<Record<string, string>>(source, {
                header: true,
                skipEmptyLines: true,
              });
              if (result.errors.length) throw new Error(result.errors[0].message);
              parsed = result.data.map((row) => {
                const copy: Record<string, unknown> = { ...row };
                for (const k of ["options", "correctOptions"]) copy[k] = JSON.parse(row[k] || "[]");
                for (const k of ["marks", "negativeMarks", "numericTolerance"])
                  copy[k] = Number(row[k] || 0);
                for (const k of ["numericAnswer", "year", "questionNumber"])
                  copy[k] = row[k] ? Number(row[k]) : null;
                copy.paperSet = row.paperSet || null;
                return copy;
              });
            }
            if (!Array.isArray(parsed)) throw new Error("Use a JSON array of questions.");
            setRows(parsed);
            run<ImportResult[]>("admin-import-preview", { rows: parsed }, setPreview);
          } catch (e) {
            setParseError(e instanceof Error ? e.message : "Invalid data");
          }
        }}
      >
        Validate import
      </Button>
      {(parseError || error) && <p className="error">{parseError || error}</p>}
      {preview && (
        <>
          <div className="notice">
            {preview.filter((r) => r.valid).length} valid · {preview.filter((r) => !r.valid).length}{" "}
            invalid or duplicate
          </div>
          {preview.map((r) => (
            <p className={r.valid ? "success" : "error"} key={r.index}>
              Row {r.index + 1}: {r.valid ? "Ready to import" : r.error}
            </p>
          ))}
          <Button
            disabled={pending || preview.some((r) => !r.valid)}
            onClick={() =>
              run("admin-import", { rows }, () => {
                setPreview(null);
                setSource("");
                router.refresh();
              })
            }
          >
            Confirm and import {preview.length} questions
          </Button>
        </>
      )}
      {message && !preview && <p className="success">{message}</p>}
    </div>
  );
}
export function TestForm({ questions }: { questions: { id: string; text: string }[] }) {
  const { run, pending, error, message } = useAction();
  const router = useRouter();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(
          "admin-test",
          {
            title: f.get("title"),
            description: f.get("description"),
            durationMinutes: f.get("durationMinutes"),
            questionIds: f.getAll("questionIds"),
          },
          () => router.refresh(),
        );
      }}
    >
      <label>
        Test title
        <input name="title" required minLength={5} />
      </label>
      <label>
        Description
        <textarea name="description" required minLength={10} />
      </label>
      <label>
        Duration (minutes)
        <input type="number" name="durationMinutes" min={1} max={300} defaultValue={180} />
      </label>
      <fieldset style={{ border: 0, padding: 0 }}>
        <legend>Verified questions</legend>
        <div className="stack" style={{ maxHeight: 300, overflow: "auto", marginTop: 15 }}>
          {questions.map((q) => (
            <label className="checkbox-label" key={q.id}>
              <input name="questionIds" type="checkbox" value={q.id} />
              {q.text.slice(0, 100)}
            </label>
          ))}
        </div>
      </fieldset>
      <Button disabled={pending}>Create published test</Button>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}
    </form>
  );
}
