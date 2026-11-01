import Link from "next/link";
import { adminPageUser } from "@/server/session";
import { db } from "@/server/db";
import { Card, Heading } from "@/components/ui";
import { LearningReview } from "@/features/admin/learning-review";
export default async function Page() {
  await adminPageUser();
  const [exercises, projects] = await Promise.all([
    db.exerciseSubmission.findMany({
      where: { status: "PENDING_REVIEW" },
      orderBy: { createdAt: "asc" },
      take: 100,
      include: { user: { select: { name: true } }, exercise: true },
    }),
    db.projectSubmission.findMany({
      where: { submittedAt: { not: null }, reviewedAt: null, project: { moduleId: { not: null } } },
      take: 100,
      orderBy: { submittedAt: "asc" },
      include: { user: { select: { name: true } }, project: true },
    }),
  ]);
  return (
    <div className="stack">
      <Heading
        title="Learning reviews"
        description="Review student work against the published requirements. Source code is displayed as text and is never executed here. The oldest 100 pending items per type are shown."
      />
      <Link href="/admin/courses">Manage curriculum</Link>
      {!exercises.length && !projects.length && <Card>No pending learning submissions.</Card>}
      {exercises.map((s) => (
        <Card key={s.id}>
          <h2>
            {s.exercise.title} — {s.user.name}
          </h2>
          <p>{s.exercise.statement}</p>
          <pre>
            <code>{s.source}</code>
          </pre>
          <details>
            <summary>Reviewer reference</summary>
            <p>{s.exercise.explanation}</p>
            <pre>{s.exercise.referenceSolution}</pre>
          </details>
          <LearningReview id={s.id} />
        </Card>
      ))}
      {projects.map((s) => (
        <Card key={s.id}>
          <h2>
            {s.project.title} — {s.user.name}
          </h2>
          <p>{s.description}</p>
          {s.githubUrl && /^https:\/\//.test(s.githubUrl) && (
            <a href={s.githubUrl} rel="noreferrer" target="_blank">
              Submitted repository
            </a>
          )}
          <ul>
            {s.project.rubric.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <LearningReview id={s.id} project />
        </Card>
      ))}
    </div>
  );
}
