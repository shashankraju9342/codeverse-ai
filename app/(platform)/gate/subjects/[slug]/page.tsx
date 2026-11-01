import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { pageUser } from "@/server/session";
import { Heading, Card, Progress } from "@/components/ui";
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const user = await pageUser();
  const { slug } = await params;
  const subject = await db.gateSubject.findUnique({
    where: { slug },
    include: {
      topics: {
        include: {
          mastery: { where: { userId: user.id } },
          _count: { select: { questions: { where: { status: "VERIFIED" } } } },
        },
      },
    },
  });
  if (!subject) notFound();
  return (
    <>
      <Heading
        eyebrow="GATE CS · Subject map"
        title={subject.name}
        description="Build understanding one topic at a time."
        action={
          <Link className="button primary" href={`/gate/pyq?subject=${subject.id}`}>
            Practice subject
          </Link>
        }
      />
      <div className="grid grid-2">
        {subject.topics.map((t) => (
          <Card key={t.id}>
            <h2>{t.name}</h2>
            <p>
              {t._count.questions} available questions · {t.mastery[0]?.attempted ?? 0} attempts
            </p>
            <Progress value={t.mastery[0]?.mastery ?? 0} />
            <p className="tiny" style={{ marginTop: 15 }}>
              {t.mastery[0]?.mastery ?? 0}% mastery
            </p>
            <div className="row wrap" style={{ marginTop: 15, gap: 8 }}>
              {t._count.questions ? (
                <Link href={`/gate/pyq?topic=${t.id}`} className="button secondary">
                  Practice topic
                </Link>
              ) : null}
              <Link
                href={`/notebooks?topic=${encodeURIComponent(`${subject.name} - ${t.name}`)}`}
                className="button secondary"
              >
                Study in Notebook
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
