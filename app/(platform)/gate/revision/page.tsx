import Link from "next/link";
import { db } from "@/server/db";
import { pageUser } from "@/server/session";
import { Heading, Card, Empty, Badge } from "@/components/ui";
import { GateNav } from "@/components/gate-nav";
import { formatDate } from "@/lib/utils";
export default async function Page() {
  const user = await pageUser();
  const items = await db.gateTopicMastery.findMany({
    where: { userId: user.id },
    include: { topic: true },
    orderBy: { nextRevisionAt: "asc" },
  });
  return (
    <>
      <Heading
        title="Come back before you forget."
        description="Review intervals adapt from your saved answers: 1, 3, 7, 14 and 30 days."
      />
      <GateNav active="/gate/revision" />
      {items.length ? (
        <Card>
          {items.map((m) => (
            <div className="list-row" key={m.id}>
              <div>
                <h3>{m.topic.name}</h3>
                <p>
                  Next review {formatDate(m.nextRevisionAt)} · {m.mastery}% mastery
                </p>
              </div>
              <div className="row wrap">
                <Badge tone={m.nextRevisionAt <= new Date() ? "violet" : ""}>
                  {m.nextRevisionAt <= new Date() ? "Due now" : "Upcoming"}
                </Badge>
                <Link className="button secondary small" href={`/gate/pyq?topic=${m.topicId}`}>
                  Review
                </Link>
                <Link
                  className="button secondary small"
                  href={`/notebooks?topic=${encodeURIComponent(m.topic.name)}`}
                >
                  Study in Notebook
                </Link>
              </div>
            </div>
          ))}
        </Card>
      ) : (
        <Empty
          title="Your revision list grows with practice."
          description="Submit a few answers and we’ll schedule the topics to revisit."
          href="/gate/pyq"
          label="Start practice"
        />
      )}
    </>
  );
}
