import Link from "next/link";
import { catalogPlan, flagshipRoadmaps } from "@/prisma/curriculum/roadmaps";
import { db } from "@/server/db";
import { Card, Heading } from "@/components/ui";
export default async function Page() {
  const courses = await db.course.findMany({
    orderBy: { title: "asc" },
    select: { slug: true, title: true, published: true, curriculumState: true },
  });
  return (
    <div className="stack">
      <Heading
        title="Course expansion roadmap"
        description="Published modules are available now. Introductory samplers and planned outlines are not complete beginner-to-advanced courses. GATE remains a separate preparation track."
      />
      <Card>
        <h2>Current courses</h2>
        {courses.map((c) => (
          <p key={c.slug}>
            {c.published ? <Link href={"/courses/" + c.slug}>{c.title}</Link> : c.title} —{" "}
            {c.published
              ? c.curriculumState === "PARTIAL"
                ? "Partially implemented"
                : "Introductory sampler"
              : "Draft outline; no lessons published"}
          </p>
        ))}
      </Card>
      {Object.entries(flagshipRoadmaps).map(([slug, stages]) => (
        <Card key={slug}>
          <h2>{courses.find((c) => c.slug === slug)?.title ?? slug}</h2>
          {stages.map((s) => (
            <section key={s.stage}>
              <h3>{s.stage}</h3>
              <p>{s.outcome}</p>
              <ul>
                {s.modules.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              <p>Planned project: {s.project}</p>
            </section>
          ))}
        </Card>
      ))}
      {Object.entries(catalogPlan).map(([category, topics]) => (
        <Card key={category}>
          <h2>{category}</h2>
          <p>
            Catalog coverage plan. Topics below remain pending unless included in a published module
            above.
          </p>
          <p>{topics.join(" · ")}</p>
        </Card>
      ))}
    </div>
  );
}
