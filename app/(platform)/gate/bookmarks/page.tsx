import Link from "next/link";
import { db } from "@/server/db";
import { pageUser } from "@/server/session";
import { Heading, Card, Empty } from "@/components/ui";
import { GateNav } from "@/components/gate-nav";
import { BookmarkNote } from "@/features/gate/saved-tools";
import { ActionButton } from "@/components/action-button";
export default async function Page() {
  const user = await pageUser();
  const saved = await db.gateBookmark.findMany({
    where: { userId: user.id },
    include: { question: { include: { topic: true } } },
  });
  return (
    <>
      <Heading
        title="Keep the good questions close."
        description="Your saved questions and private notes, ready to revisit."
      />
      <GateNav active="/gate/bookmarks" />
      {saved.length ? (
        <div className="stack">
          {saved.map((b) => (
            <Card key={b.id}>
              <p className="tiny accent">{b.question.topic.name}</p>
              <h3 className="question-text">{b.question.text}</h3>
              <BookmarkNote questionId={b.questionId} note={b.note} />
              <div className="row wrap" style={{ marginTop: 20 }}>
                <Link href={`/gate/pyq?question=${b.questionId}`} className="button secondary">
                  Practice this question
                </Link>
                <ActionButton
                  action="bookmark"
                  body={{ questionId: b.questionId, saved: false }}
                  variant="ghost"
                >
                  Remove bookmark
                </ActionButton>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Empty
          title="Nothing saved just yet."
          description="Bookmark a question during practice to keep it here."
          href="/gate/pyq"
          label="Explore questions"
        />
      )}
    </>
  );
}
