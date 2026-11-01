import Link from "next/link";
import { Target, CheckCircle2, Clock, TrendingUp, Sparkles } from "lucide-react";
import { pageUser } from "@/server/session";
import { db } from "@/server/db";
import { Heading, Stat, Card, Progress, Badge, Empty } from "@/components/ui";
import { GateNav } from "@/components/gate-nav";
import { GateDisclaimer } from "@/components/public-shell";
import { estimatePracticeScore } from "@/lib/gate";
import { percent } from "@/lib/utils";
export default async function Gate() {
  const user = await pageUser();
  const [attempts, subjects, tests] = await Promise.all([
    db.gateQuestionAttempt.findMany({
      where: { userId: user.id },
      select: { correct: true, timeSeconds: true },
    }),
    db.gateSubject.findMany({
      where: { branchId: "CS" },
      include: {
        topics: {
          include: {
            mastery: { where: { userId: user.id } },
            _count: { select: { questions: { where: { status: "VERIFIED" } } } },
          },
        },
      },
      orderBy: { position: "asc" },
    }),
    db.gateTestAttempt.findMany({
      where: { userId: user.id, submittedAt: { not: null } },
      orderBy: { submittedAt: "desc" },
      take: 5,
    }),
  ]);
  const estimate = estimatePracticeScore(
    tests.map((t) => ({ score: t.score ?? 0, maxScore: t.maxScore ?? 0 })),
  );
  const weak = subjects
    .flatMap((s) => s.topics)
    .filter((t) => t.mastery.length)
    .sort((a, b) => a.mastery[0].mastery - b.mastery[0].mastery)[0];
  return (
    <>
      <Heading
        eyebrow="GATE command center · CS"
        title="Practice with a clear purpose."
        description={`Your ${user.profile?.targetYear ?? 2027} preparation starts with the next question.`}
        action={
          <Link className="button primary" href="/gate/smart-practice">
            Continue practice
          </Link>
        }
      />
      <GateNav active="/gate" />
      <Link className="button secondary" href="/notebooks?topic=GATE%20revision">
        Source-grounded GATE study notebook
      </Link>
      <div className="grid grid-4">
        <Stat
          label="Questions attempted"
          value={attempts.length}
          detail="All saved practice and test answers"
          icon={<Target />}
        />
        <Stat
          label="Answer accuracy"
          value={`${percent(attempts.filter((a) => a.correct).length, attempts.length)}%`}
          detail={
            attempts.length
              ? "Based on your saved answers"
              : "Start practicing to establish a baseline"
          }
          icon={<CheckCircle2 />}
        />
        <Stat
          label="Average question time"
          value={
            attempts.length
              ? `${Math.round(attempts.reduce((s, a) => s + a.timeSeconds, 0) / attempts.length)}s`
              : "—"
          }
          detail="Reported active answering time"
          icon={<Clock />}
        />
        <Stat
          label="Estimated practice score"
          value={estimate === null ? "—" : `${estimate}/100`}
          detail={
            estimate === null
              ? "Available after 3 completed tests"
              : "Mean of your 5 most recent tests"
          }
          icon={<TrendingUp />}
        />
      </div>
      <div className="dashboard-grid">
        <div className="stack">
          <Card>
            <div className="row between">
              <h2 style={{ margin: 0 }}>Your CS subject map</h2>
              <Badge>11 SUBJECTS</Badge>
            </div>
            {subjects.map((s) => {
              const practiced = s.topics.filter((t) => t.mastery.length);
              const mastery = practiced.length
                ? Math.round(
                    practiced.reduce((sum, t) => sum + t.mastery[0].mastery, 0) / s.topics.length,
                  )
                : 0;
              return (
                <div className="subject-bar" key={s.id}>
                  <div className="row between">
                    <Link href={`/gate/subjects/${s.slug}`}>{s.name}</Link>
                    <span className="muted">
                      {practiced.length ? `${mastery}% mastery` : "Not started"}
                    </span>
                  </div>
                  <Progress value={mastery} />
                </div>
              );
            })}
          </Card>
          <p className="notice">
            Mastery is a transparent practice heuristic based on accuracy, evidence and speed. This
            is a Codeverse AI practice estimate and not an official GATE score.
          </p>
        </div>
        <div className="stack" style={{ alignContent: "start" }}>
          <Card className="challenge">
            <Sparkles className="accent" style={{ marginBottom: 20 }} />
            <h3>Your next best step</h3>
            {weak ? (
              <>
                <p>
                  Practice {weak.name}:{" "}
                  {percent(weak.mastery[0].correct, weak.mastery[0].attempted)}% accuracy across{" "}
                  {weak.mastery[0].attempted} attempts.
                </p>
                <Link className="button primary" href={`/gate/pyq?topic=${weak.id}`}>
                  Practice this topic
                </Link>
              </>
            ) : (
              <>
                <p>
                  A diagnostic helps identify what already makes sense and what needs another look.
                </p>
                <Link className="button primary" href="/gate/mock-tests">
                  Take a diagnostic
                </Link>
              </>
            )}
          </Card>
          <Card>
            <h3>A question bank with provenance.</h3>
            <p className="tiny">
              All starter questions are original practice material. Official PYQs require an
              authorized source and admin verification.
            </p>
            <Link className="text-link" href="/gate/pyq">
              Explore question bank
            </Link>
          </Card>
          <Card>
            <h3>Prepare at your pace.</h3>
            <p className="tiny">
              Set a target date and daily time budget to create a focused 30-day study plan.
            </p>
            <Link className="text-link" href="/gate/study-plan">
              Make a study plan
            </Link>
          </Card>
        </div>
      </div>
      {!attempts.length && (
        <Empty
          title="A clear beginning."
          description="Every answer will help build your personal practice picture."
        />
      )}
      <GateDisclaimer />
    </>
  );
}
