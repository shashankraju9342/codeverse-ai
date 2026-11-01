import Link from "next/link";
import { Clock, ClipboardList } from "lucide-react";
import { pageUser } from "@/server/session";
import { db } from "@/server/db";
import { Heading, Card, Badge } from "@/components/ui";
import { GateNav } from "@/components/gate-nav";
import { StartTest } from "@/features/gate/exam-player";
export default async function Page() {
  const user = await pageUser();
  const tests = await db.gateTest.findMany({
    where: { published: true },
    include: {
      _count: { select: { questions: true } },
      attempts: { where: { userId: user.id }, orderBy: { startedAt: "desc" }, take: 1 },
    },
    orderBy: { id: "asc" },
  });
  return (
    <>
      <Heading
        title="A rehearsal for clearer thinking."
        description="Timed tests, honest feedback, and a plan for what comes next."
      />
      <GateNav active="/gate/mock-tests" />
      <p className="notice">
        The DEMO tests contain original workflow questions, including a 65-question, 100-mark mock.
        They are not official papers or calibrated predictions. Wrong MCQs lose one third of their
        marks; MSQ and NAT have no negative marking. Answered questions marked for review are
        scored.
      </p>
      <div className="grid grid-2" style={{ marginTop: 24 }}>
        {tests.map((t) => (
          <Card key={t.id}>
            <div className="row between">
              <ClipboardList className="accent" />
              <Badge>{t.type === "DEMO" ? "DEMO" : "PRACTICE"}</Badge>
            </div>
            <h2 style={{ marginTop: 25 }}>{t.title}</h2>
            <p>{t.description}</p>
            <div className="row tiny muted" style={{ marginBottom: 24 }}>
              <Clock size={16} />
              {t.durationMinutes} minutes · {t._count.questions} questions
            </div>
            <StartTest testId={t.id} />
            {t.attempts[0]?.submittedAt && (
              <p style={{ marginTop: 20 }}>
                <Link href={`/gate/results/${t.attempts[0].id}`} className="text-link">
                  View your last result
                </Link>
              </p>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
