import Link from "next/link";
import { db } from "@/server/db";
import { pageUser } from "@/server/session";
import { Heading, Card, Empty, Badge } from "@/components/ui";
import { GateNav } from "@/components/gate-nav";
import { MistakeForm } from "@/features/gate/saved-tools";
export default async function Page() {
  const user = await pageUser();
  const mistakes = await db.gateMistake.findMany({
    where: { userId: user.id },
    include: { question: { include: { topic: true } } },
    orderBy: [{ understood: "asc" }, { count: "desc" }],
  });
  return (
    <>
      <Heading
        title="Mistakes are a map."
        description="Revisit the reasoning, leave a note, and turn a missed question into understanding."
      />
      <GateNav active="/gate/mistakes" />
      {mistakes.length ? (
        <div className="stack">
          {mistakes.map((m) => (
            <Card key={m.id}>
              <div className="row between">
                <Badge tone={m.understood ? "green" : "violet"}>
                  {m.understood ? "Understood" : "Revise again"}
                </Badge>
                <span className="tiny muted">
                  Missed {m.count} times · {m.question.topic.name}
                </span>
              </div>
              <h3 className="question-text">{m.question.text}</h3>
              <p>{m.question.explanation}</p>
              <MistakeForm id={m.id} note={m.note} understood={m.understood} />
              <Link
                className="text-link"
                href={`/gate/pyq?question=${m.questionId}`}
                style={{ display: "inline-block", marginTop: 20 }}
              >
                Retry this question
              </Link>
            </Card>
          ))}
        </div>
      ) : (
        <Empty
          title="A clean slate."
          description="Incorrect answers will appear here automatically, ready for reflection."
          href="/gate/pyq"
          label="Start practicing"
        />
      )}
    </>
  );
}
