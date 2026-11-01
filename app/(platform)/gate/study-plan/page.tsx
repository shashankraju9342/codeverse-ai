import { db } from "@/server/db";
import { pageUser } from "@/server/session";
import { Heading, Card, Badge } from "@/components/ui";
import { GateNav } from "@/components/gate-nav";
import { StudyPlanForm } from "@/features/gate/saved-tools";
import { ActionButton } from "@/components/action-button";
import { formatDate } from "@/lib/utils";
export default async function Page() {
  const user = await pageUser();
  const plan = await db.gateStudyPlan.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { tasks: { orderBy: { dueAt: "asc" } } },
  });
  return (
    <>
      <Heading
        title="Make room for steady progress."
        description="A practical 30-day plan, starting with your least-mastered topics."
      />
      <GateNav active="/gate/study-plan" />
      <div className="grid grid-2">
        <Card>
          <h2>{plan ? "Refresh your plan" : "Set your direction"}</h2>
          <StudyPlanForm />
        </Card>
        <Card>
          <h2>{plan ? `Target: ${formatDate(plan.examDate)}` : "A rhythm you can keep"}</h2>
          <p>
            The planner rotates through topics, includes revision, and reserves every seventh day
            for a mixed test. It is a rule-based schedule you can adjust by creating a new plan.
          </p>
          {plan && (
            <Badge>
              {plan.tasks.filter((t) => t.completedAt).length}/{plan.tasks.length} tasks completed
            </Badge>
          )}
        </Card>
      </div>
      {plan && (
        <Card className="stack">
          <h2>Your next 30 days</h2>
          {plan.tasks.map((t) => (
            <div className="list-row" key={t.id}>
              <div>
                <h3>{t.title}</h3>
                <p>
                  {formatDate(t.dueAt)} · {t.minutes} minutes
                </p>
              </div>
              <ActionButton
                action="study-task"
                body={{ id: t.id, complete: !t.completedAt }}
                variant="secondary"
              >
                {t.completedAt ? "Completed" : "Mark done"}
              </ActionButton>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
