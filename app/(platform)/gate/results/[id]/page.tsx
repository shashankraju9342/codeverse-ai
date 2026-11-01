import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { pageUser } from "@/server/session";
import { db } from "@/server/db";
import { Heading, Stat, Card, Badge } from "@/components/ui";
import type { SnapshotQuestion, TestAnswers } from "@/server/gate";
import { percent, formatDate } from "@/lib/utils";
import { summarizeResults } from "@/lib/gate";
import { MathText } from "@/components/math-text";
import { ActionButton } from "@/components/action-button";
type Result = {
  id: string;
  subject: string;
  topic: string;
  type: string;
  difficulty: string;
  timeSeconds: number;
  correct: boolean;
  attempted: boolean;
  marks: number;
};
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await pageUser();
  const { id } = await params;
  const a = await db.gateTestAttempt.findFirst({
    where: { id, userId: user.id },
    include: { test: true },
  });
  if (!a) notFound();
  if (!a.submittedAt) redirect(`/gate/mock-tests/${id}`);
  const result = a.result as unknown as Result[];
  const qs = a.snapshot as unknown as SnapshotQuestion[];
  const answers = a.answers as unknown as TestAnswers;
  const attempted = result.filter((r) => r.attempted).length;
  const correct = result.filter((r) => r.correct).length;
  const summary = summarizeResults(result);
  const topics = [...new Set(result.map((r) => r.topic))].map((topic) => ({
    topic,
    ...summarizeResults(result.filter((r) => r.topic === topic)),
    topicId: qs.find((q) => q.topic === topic)!.topicId,
  }));
  const groups = [...new Set(result.map((r) => r.subject))].map((subject) => {
    const rows = result.filter((r) => r.subject === subject);
    return {
      subject,
      attempted: rows.filter((r) => r.attempted).length,
      correct: rows.filter((r) => r.correct).length,
      marks: rows.reduce((s, r) => s + r.marks, 0),
      time: rows.reduce((s, r) => s + r.timeSeconds, 0),
    };
  });
  return (
    <>
      <Heading
        eyebrow={`Completed ${formatDate(a.submittedAt)}`}
        title="Every attempt teaches you something."
        description={a.test.title}
        action={
          <Link href="/gate/smart-practice" className="button primary">
            Practice your next topic
          </Link>
        }
      />
      <div className="grid grid-4">
        <Stat
          label="Practice score"
          value={`${a.score?.toFixed(2)} / ${a.maxScore}`}
          detail="Includes configured negative marking"
        />
        <Stat
          label="Accuracy"
          value={`${percent(correct, attempted)}%`}
          detail={`${correct} correct · ${attempted - correct} incorrect`}
        />
        <Stat
          label="Attempt rate"
          value={`${percent(attempted, qs.length)}%`}
          detail={`${qs.length - attempted} unanswered`}
        />
        <Stat
          label="Elapsed time"
          value={`${Math.min(Math.round((a.submittedAt.getTime() - a.startedAt.getTime()) / 60000), Math.round((a.expiresAt.getTime() - a.startedAt.getTime()) / 60000))} min`}
          detail="No fabricated percentile or rank"
        />
      </div>
      <Card className="table-wrap">
        <h2>Where the marks went</h2>
        <p>
          {summary.earned.toFixed(2)} earned − {summary.deductions.toFixed(2)} negative marking ={" "}
          {summary.net.toFixed(2)} net marks.
        </p>
        <p>
          {summary.incorrect} incorrect · {summary.unanswered} unanswered · {summary.averageSeconds}
          s average per attempted question.
        </p>
        {summary.deductions > 0 && (
          <p className="notice">
            Incorrect MCQs cost {summary.deductions.toFixed(2)} marks. Revisit their explanations
            and distinguish confident solutions from guesses before your next timed attempt.
          </p>
        )}
      </Card>
      <Card className="table-wrap">
        <h2>Subject breakdown</h2>
        <table>
          <thead>
            <tr>
              <th>Subject</th>
              <th>Attempted</th>
              <th>Correct</th>
              <th>Accuracy</th>
              <th>Marks</th>
              <th>Avg. time</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.subject}>
                <td>{g.subject}</td>
                <td>{g.attempted}</td>
                <td>{g.correct}</td>
                <td>{percent(g.correct, g.attempted)}%</td>
                <td>{g.marks.toFixed(2)}</td>
                <td>
                  {summarizeResults(result.filter((r) => r.subject === g.subject)).averageSeconds}s
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <div className="grid grid-2" style={{ margin: "24px 0" }}>
        {["type", "difficulty"].map((key) => (
          <Card key={key}>
            <h2>{key === "type" ? "Question types" : "Difficulty"}</h2>
            {[...new Set(result.map((r) => r[key as "type" | "difficulty"]))].map((value) => {
              const rows = result.filter((r) => r[key as "type" | "difficulty"] === value);
              return (
                <div className="list-row" key={value}>
                  <span>{value}</span>
                  <span>
                    {rows.filter((r) => r.correct).length}/{rows.length} correct ·{" "}
                    {rows.reduce((s, r) => s + r.marks, 0).toFixed(2)} marks
                  </span>
                </div>
              );
            })}
          </Card>
        ))}
      </div>
      <h2>Review your reasoning</h2>
      <Card className="table-wrap">
        <h2>Topic analysis & next steps</h2>
        <table>
          <thead>
            <tr>
              <th>Topic</th>
              <th>Correct / Incorrect / Unanswered</th>
              <th>Net marks</th>
              <th>Next step</th>
            </tr>
          </thead>
          <tbody>
            {topics.map((t) => (
              <tr key={t.topic}>
                <td>{t.topic}</td>
                <td>
                  {t.correct} / {t.incorrect} / {t.unanswered}
                </td>
                <td>{t.net.toFixed(2)}</td>
                <td>
                  <Link className="text-link" href={`/gate/smart-practice?topic=${t.topicId}`}>
                    {t.incorrect
                      ? "Repair mistakes"
                      : t.unanswered
                        ? "Build confidence"
                        : "Reinforce"}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <div className="stack">
        {qs.map((q, i) => {
          const r = result.find((r) => r.id === q.id)!;
          const response = answers[q.id]?.answer;
          return (
            <Card key={q.id}>
              <div className="row wrap">
                <Badge tone={r.correct ? "green" : ""}>
                  {r.correct ? "Correct" : r.attempted ? "Incorrect" : "Unanswered"}
                </Badge>
                <span className="tiny muted">
                  {q.type} · {q.subject}
                </span>
              </div>
              <h3 className="question-text">
                {i + 1}. <MathText text={q.text} />
              </h3>
              <p className="tiny">
                Your answer:{" "}
                {Array.isArray(response)
                  ? response.map((n) => q.options[n]).join(", ") || "—"
                  : (response ?? "—")}
              </p>
              <p className="tiny">
                {r.marks.toFixed(2)} / {q.marks} marks · {r.timeSeconds}s · {q.sourceLabel}
                {a.reviewIds.includes(q.id) ? " · Marked for review" : ""}
              </p>
              <div className="explanation">
                <b>
                  Answer:{" "}
                  {q.type === "NAT"
                    ? q.numericAnswer
                    : q.correctOptions.map((n) => q.options[n]).join("; ")}
                </b>
                {q.type === "NAT" && (
                  <p>
                    Accepted interval:{" "}
                    {Number(((q.numericAnswer ?? 0) - q.numericTolerance).toFixed(6))} to{" "}
                    {Number(((q.numericAnswer ?? 0) + q.numericTolerance).toFixed(6))} (inclusive)
                  </p>
                )}
                <p>
                  <MathText text={q.explanation} />
                </p>
              </div>
              <div className="row wrap">
                <Link href={`/gate/pyq?question=${q.id}`} className="button secondary">
                  Retry question
                </Link>
                <ActionButton
                  action="bookmark"
                  body={{ questionId: q.id, saved: true }}
                  variant="ghost"
                >
                  Save to bookmarks
                </ActionButton>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
