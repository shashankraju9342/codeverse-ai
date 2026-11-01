import Link from "next/link";
import { Award } from "lucide-react";
import { db } from "@/server/db";
import { pageUser } from "@/server/session";
import { Heading, Card, Empty } from "@/components/ui";
import { formatDate } from "@/lib/utils";
export default async function Page() {
  const user = await pageUser();
  const certificates = await db.certificate.findMany({
    where: { userId: user.id },
    include: { course: true },
  });
  return (
    <>
      <Heading
        title="Proof of your progress."
        description="Codeverse completion certificates recognize completed coursework. They are not accredited qualifications."
      />
      {certificates.length ? (
        <div className="grid grid-2">
          {certificates.map((c) => (
            <Card key={c.id}>
              <Award size={35} className="accent" />
              <h2 style={{ marginTop: 20 }}>{c.course.title}</h2>
              <p>Completed {formatDate(c.issuedAt)}</p>
              <Link className="button secondary" href={`/certificate/${c.id}`}>
                View certificate
              </Link>
            </Card>
          ))}
        </div>
      ) : (
        <Empty
          title="Your first certificate is ahead."
          description="Finish every lesson and pass the course quiz to earn a completion certificate."
          href="/my-learning"
          label="Continue learning"
        />
      )}
    </>
  );
}
