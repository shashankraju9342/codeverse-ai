import Link from "next/link";
import { gateAnalytics } from "@/server/gate-analytics";
import { pageUser } from "@/server/session";
import { Heading, Card, Stat, Empty } from "@/components/ui";
import { GateNav } from "@/components/gate-nav";
import { ScoreChart, AccuracyChart } from "@/components/charts";
import { percent, formatDate } from "@/lib/utils";
import { performanceTrend } from "@/lib/gate-analytics";
export default async function Page() {
  const user = await pageUser();
  const { attempts, tests, mastery, latestScore, examSummary } = await gateAnalytics(user.id);
  const recent = (days: number) =>
    attempts.filter((a) => a.createdAt.getTime() > Date.now() - days * 86400000);
  const accuracy = (days: number) =>
    percent(recent(days).filter((a) => a.correct).length, recent(days).length);
  const trend = performanceTrend(attempts, new Date());
  const deductions = attempts.reduce((sum, a) => sum + Math.max(0, -a.marks), 0);
  const subjects = [...new Set(attempts.map((a) => a.question.topic.subject.name))].map((name) => {
    const rows = attempts.filter((a) => a.question.topic.subject.name === name);
    return {
      name,
      accuracy: percent(rows.filter((a) => a.correct).length, rows.length),
      attempted: rows.length,
      average: Math.round(rows.reduce((s, a) => s + a.timeSeconds, 0) / rows.length),
    };
  });
  return (
    <>
      <Heading
        title="See the progress behind the practice."
        description="Calculated from your saved answers and completed tests. No simulated scores."
      />
      <GateNav active="/gate/analytics" />
      {!attempts.length && !tests.length ? (
        <Empty
          title="Your first answers will start the story."
          description="Practice a few questions to see accuracy, speed and topic strengths here."
          href="/gate/pyq"
          label="Start practicing"
        />
      ) : (
        <>
          <div className="grid grid-4">
            <Stat
              label="7-day accuracy"
              value={recent(7).length ? `${accuracy(7)}%` : "—"}
              detail={`${recent(7).length} attempts`}
            />
            <Stat
              label="30-day accuracy"
              value={recent(30).length ? `${accuracy(30)}%` : "—"}
              detail={`${recent(30).length} attempts`}
            />
            <Stat
              label="Revision topics due"
              value={mastery.filter((m) => m.nextRevisionAt <= new Date()).length}
              detail="Based on your revision schedule"
            />
            <Stat
              label="Completed tests"
              value={tests.length}
              detail="Historical question snapshots preserved"
            />
          </div>
          <div className="grid grid-3" style={{ marginTop: 24 }}>
            <Stat
              label="Latest exam score"
              value={latestScore === null ? "—" : latestScore.toFixed(2)}
              detail="Most recently completed exam"
            />
            <Stat
              label="Exam answers"
              value={`${examSummary.correct} correct · ${examSummary.incorrect} incorrect`}
              detail="Across completed exams"
            />
            <Stat
              label="Unanswered exam questions"
              value={examSummary.unanswered}
              detail="Across completed exams"
            />
          </div>
          <div className="grid grid-2" style={{ marginTop: 24 }}>
            <Card>
              <h2>Is your practice improving?</h2>
              <p>
                Last 7 days ({trend.current.count} answers) compared with the preceding 7 days (
                {trend.previous.count} answers).
              </p>
              <p>
                Accuracy change:{" "}
                <b>
                  {trend.accuracyDelta === null
                    ? "Not enough history"
                    : `${trend.accuracyDelta > 0 ? "+" : ""}${trend.accuracyDelta} percentage points`}
                </b>
              </p>
              <p>
                Average time change:{" "}
                <b>
                  {trend.secondsDelta === null
                    ? "Not enough history"
                    : `${Math.abs(trend.secondsDelta)}s ${trend.secondsDelta < 0 ? "faster" : trend.secondsDelta > 0 ? "slower" : "change"}`}
                </b>
              </p>
              <p className="tiny muted">
                Question difficulty and topic mix can differ. Faster answers only help when accuracy
                holds up.
              </p>
            </Card>
            <Card>
              <h2>Why marks are being lost</h2>
              <p>
                {attempts.filter((a) => !a.correct).length} incorrect answers ·{" "}
                {deductions.toFixed(2)} marks deducted across saved attempts.
              </p>
              <p>
                Use the mistake book to repair reasoning. Unanswered questions and marks by topic
                are shown separately in each test result.
              </p>
              <Link className="button secondary" href="/gate/mistakes">
                Review mistakes
              </Link>
            </Card>
          </div>
          <div className="grid grid-2" style={{ marginTop: 24 }}>
            <Card>
              <h2>Practice test score trend</h2>
              {tests.length ? (
                <ScoreChart
                  data={tests.map((t, i) => ({
                    name: `Test ${i + 1}`,
                    score: t.maxScore ? Math.round(((t.score ?? 0) / t.maxScore) * 100) : 0,
                  }))}
                />
              ) : (
                <Empty
                  title="No test results yet."
                  description="Your completed test scores will appear here."
                  href="/gate/mock-tests"
                  label="Take a test"
                />
              )}
            </Card>
            <Card>
              <h2>Subject accuracy</h2>
              <AccuracyChart data={subjects} />
            </Card>
          </div>
          <div className="grid grid-2" style={{ marginTop: 24 }}>
            <Card>
              <h2>Needs your attention</h2>
              {mastery.slice(0, 3).map((m) => (
                <div className="list-row" key={m.id}>
                  <div>
                    <h3>{m.topic.name}</h3>
                    <p>
                      {percent(m.correct, m.attempted)}% accuracy · {m.attempted} attempts ·{" "}
                      {Math.round(m.averageTime)}s average
                    </p>
                  </div>
                  <Link href={`/gate/pyq?topic=${m.topicId}`} className="text-link">
                    Practice
                  </Link>
                </div>
              ))}
            </Card>
            <Card>
              <h2>Your strongest practiced topics</h2>
              {mastery
                .slice()
                .reverse()
                .slice(0, 3)
                .map((m) => (
                  <div className="list-row" key={m.id}>
                    <div>
                      <h3>{m.topic.name}</h3>
                      <p>
                        {m.mastery}% mastery · Evidence: {Math.round(m.confidence * 20)} distinct
                        questions
                      </p>
                    </div>
                  </div>
                ))}
              <p className="tiny">
                Small samples are uncertain. Mastery is a practice heuristic, not a validated exam
                prediction.
              </p>
            </Card>
          </div>
          <Card className="table-wrap">
            <h2>Topic mastery & revision</h2>
            <p className="tiny muted">
              Mastery uses the latest answer to each of up to 20 distinct questions. Repeating one
              answer cannot create extra evidence. Incorrect answers reset revision to one day;
              successful due reviews advance through 1, 3, 7, 14 and 30 days.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Topic</th>
                  <th>Mastery</th>
                  <th>Evidence</th>
                  <th>All-time accuracy</th>
                  <th>Next review</th>
                  <th>Practice</th>
                </tr>
              </thead>
              <tbody>
                {mastery.map((m) => (
                  <tr key={m.id}>
                    <td>{m.topic.name}</td>
                    <td>{m.mastery}%</td>
                    <td>{Math.round(m.confidence * 20)} / 20</td>
                    <td>{percent(m.correct, m.attempted)}%</td>
                    <td>{formatDate(m.nextRevisionAt)}</td>
                    <td>
                      <Link className="text-link" href={`/gate/smart-practice?topic=${m.topicId}`}>
                        Practice
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card className="table-wrap">
            <h2>Test history</h2>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Score</th>
                  <th>Review</th>
                </tr>
              </thead>
              <tbody>
                {tests.map((t) => (
                  <tr key={t.id}>
                    <td>{formatDate(t.submittedAt!)}</td>
                    <td>
                      {t.score?.toFixed(2)} / {t.maxScore}
                    </td>
                    <td>
                      <Link className="text-link" href={`/gate/results/${t.id}`}>
                        View analysis
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </>
  );
}
