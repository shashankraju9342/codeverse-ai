import Link from "next/link";
import { db } from "@/server/db";
import { PublicHeader } from "@/components/public-shell";
import { formatDate } from "@/lib/utils";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await db.certificate.findUnique({
    where: { id },
    include: { course: { select: { title: true } } },
  });
  return (
    <>
      <PublicHeader />
      <main id="main" className="long-content">
        <div className="card">
          <div className="eyebrow">Certificate verification</div>
          <h1>{c ? "Valid completion certificate" : "Certificate not found"}</h1>
          {c ? (
            <>
              <p>
                <strong>{c.studentName}</strong> completed <strong>{c.course.title}</strong> on{" "}
                {formatDate(c.issuedAt)}.
              </p>
              <p className="tiny">
                Curriculum version {c.curriculumVersion}. Later course expansions are not included.
              </p>
              <p className="tiny">
                This is a Codeverse AI course completion record, not an accredited qualification.
              </p>
              <Link href={`/certificate/${id}`} className="button secondary">
                View certificate
              </Link>
            </>
          ) : (
            <p>Check the certificate identifier and try again.</p>
          )}
        </div>
      </main>
    </>
  );
}
