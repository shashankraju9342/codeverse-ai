import { adminPageUser } from "@/server/session";
import { db } from "@/server/db";
import { Heading, Stat, Card, Empty } from "@/components/ui";
import { ActionButton } from "@/components/action-button";
import { formatDate } from "@/lib/utils";
import Link from "next/link";
export default async function Page() {
  await adminPageUser();
  const [users, enrollments, attempts, questions, reviews, projects, audits, reports] =
    await Promise.all([
      db.user.count(),
      db.enrollment.count(),
      db.gateQuestionAttempt.count(),
      db.gateQuestion.count(),
      db.review.findMany({ where: { approved: false }, include: { course: true, user: true } }),
      db.projectSubmission.findMany({
        where: { submittedAt: { not: null }, reviewedAt: null, project: { moduleId: null } },
        include: { project: true, user: true },
      }),
      db.auditLog.findMany({
        take: 15,
        orderBy: { createdAt: "desc" },
        include: { user: { select: { name: true } } },
      }),
      db.questionReport.findMany({ where: { resolved: false }, include: { question: true } }),
    ]);
  return (
    <>
      <Heading
        eyebrow="Administration"
        title="Keep the learning experience trustworthy."
        description="Manage original content, review submissions and inspect administrative changes."
      />
      <p>
        <Link href="/admin/learning-reviews">Review course exercises and projects</Link>
      </p>
      <div className="grid grid-4">
        <Stat label="Accounts" value={users} />
        <Stat label="Enrollments" value={enrollments} />
        <Stat label="Question bank" value={questions} />
        <Stat label="Saved GATE attempts" value={attempts} />
      </div>
      <div className="grid grid-2" style={{ marginTop: 24 }}>
        <Card>
          <h2>Project review queue</h2>
          {projects.length ? (
            projects.map((p) => (
              <div className="stack admin-review-entry" key={p.id}>
                <h3>
                  {p.project.title} · {p.user.name}
                </h3>
                <p>{p.description}</p>
                {p.githubUrl && (
                  <a className="text-link" href={p.githubUrl} target="_blank" rel="noreferrer">
                    Open submitted repository
                  </a>
                )}
                <div className="row wrap">
                  <ActionButton action="admin-project" body={{ id: p.id, approved: true }}>
                    Approve & award XP
                  </ActionButton>
                  <ActionButton
                    action="admin-project"
                    body={{ id: p.id, approved: false }}
                    variant="secondary"
                  >
                    Request revision
                  </ActionButton>
                </div>
              </div>
            ))
          ) : (
            <Empty
              title="No projects awaiting review."
              description="Submitted projects will appear here."
            />
          )}
        </Card>
        <Card>
          <h2>Course review moderation</h2>
          {reviews.length ? (
            reviews.map((r) => (
              <div key={r.id} className="stack admin-review-entry">
                <h3>
                  {r.course.title} · {r.rating}/5
                </h3>
                <p>{r.text}</p>
                <ActionButton action="admin-review" body={{ id: r.id, approved: true }}>
                  Publish review
                </ActionButton>
              </div>
            ))
          ) : (
            <Empty
              title="No reviews awaiting moderation."
              description="Eligible learner reviews will appear here."
            />
          )}
        </Card>
      </div>
      <Card>
        <h2>Question reports</h2>
        {reports.length ? (
          reports.map((r) => (
            <div className="list-row" key={r.id}>
              <div>
                <h3>{r.question.text}</h3>
                <p>{r.reason}</p>
              </div>
              <ActionButton action="admin-report" body={{ id: r.id }} variant="secondary">
                Resolve report
              </ActionButton>
            </div>
          ))
        ) : (
          <p>No open reports.</p>
        )}
      </Card>
      <Card className="table-wrap">
        <h2>Audit trail</h2>
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Administrator</th>
              <th>Action</th>
              <th>Entity</th>
            </tr>
          </thead>
          <tbody>
            {audits.map((a) => (
              <tr key={a.id}>
                <td>{formatDate(a.createdAt)}</td>
                <td>{a.user.name}</td>
                <td>{a.action}</td>
                <td>
                  {a.entity} · {a.entityId}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!audits.length && <p>No administrative changes yet.</p>}
      </Card>
    </>
  );
}
