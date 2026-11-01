import Link from "next/link";
import { notFound } from "next/navigation";
import { Award } from "lucide-react";
import { db } from "@/server/db";
import { Brand } from "@/components/brand";
import { PrintButton } from "@/components/print-button";
import { formatDate } from "@/lib/utils";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await db.certificate.findUnique({ where: { id }, include: { course: true } });
  if (!c) notFound();
  return (
    <main id="main">
      <div className="certificate">
        <div className="row" style={{ justifyContent: "center" }}>
          <Brand />
        </div>
        <Award className="accent" size={55} style={{ margin: "35px auto 15px" }} />
        <div className="eyebrow">Certificate of completion</div>
        <h1>A milestone worth celebrating.</h1>
        <p>This recognizes that</p>
        <div className="student-name">{c.studentName}</div>
        <p>completed the lessons and passed the knowledge checkpoint for</p>
        <h2>{c.course.title}</h2>
        <p>{c.course.skills.join(" · ")}</p>
        <p>Issued {formatDate(c.issuedAt)}</p>
        <p>
          Curriculum version {c.curriculumVersion}. This record covers the requirements at issuance,
          not later course expansions.
        </p>
        <p className="tiny">
          Certificate ID: {c.id}
          <br />
          <Link className="accent" href={`/verify/${c.id}`}>
            Verify this certificate
          </Link>
        </p>
        <p className="tiny">
          A Codeverse AI completion certificate. No accreditation or official GATE affiliation is
          implied.
        </p>
        <PrintButton />
      </div>
    </main>
  );
}
