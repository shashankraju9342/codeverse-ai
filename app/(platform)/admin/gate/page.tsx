import Link from "next/link";
import { adminPageUser } from "@/server/session";
import { db } from "@/server/db";
import { Heading, Card, Badge } from "@/components/ui";
import { QuestionImport, TestForm } from "@/features/admin/admin-forms";
import { ActionButton } from "@/components/action-button";
export default async function Page() {
  await adminPageUser();
  const [questions, topics] = await Promise.all([
    db.gateQuestion.findMany({ include: { topic: true }, orderBy: { createdAt: "desc" } }),
    db.gateTopic.findMany({ orderBy: { name: "asc" } }),
  ]);
  return (
    <>
      <Heading
        title="Questions with a clear source."
        description="Validate, review and publish original or authorized material."
      />
      <div className="grid grid-2">
        <Card>
          <h2>Import & manual entry</h2>
          <QuestionImport topics={topics} />
        </Card>
        <Card>
          <h2>Create a test</h2>
          <TestForm questions={questions.filter((q) => q.status === "VERIFIED")} />
        </Card>
      </div>
      <Card className="table-wrap">
        <h2>Question review queue</h2>
        <table>
          <thead>
            <tr>
              <th>Question</th>
              <th>Topic</th>
              <th>Source</th>
              <th>Status</th>
              <th>Review</th>
            </tr>
          </thead>
          <tbody>
            {questions.map((q) => (
              <tr key={q.id}>
                <td style={{ minWidth: 260 }}>
                  <details>
                    <summary>{q.text.slice(0, 100)}…</summary>
                    <p>{q.text}</p>
                    <p>{q.options.map((o, i) => `${i}: ${o}`).join(" · ")}</p>
                    <p>Key: {q.type === "NAT" ? q.numericAnswer : q.correctOptions.join(", ")}</p>
                    <p>{q.explanation}</p>
                  </details>
                </td>
                <td>{q.topic.name}</td>
                <td>
                  <Badge>{q.sourceLabel}</Badge>
                  <p className="tiny">{q.sourceName}</p>
                </td>
                <td>{q.status}</td>
                <td>
                  <Link className="text-link" href={`/admin/gate/${q.id}`}>
                    Edit question
                  </Link>
                  <ActionButton
                    action="admin-question-status"
                    body={{ id: q.id, status: q.status === "VERIFIED" ? "ARCHIVED" : "VERIFIED" }}
                    variant="secondary"
                  >
                    {q.status === "VERIFIED" ? "Archive" : "Verify"}
                  </ActionButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
