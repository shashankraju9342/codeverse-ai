import Link from "next/link";
import { Blocks } from "lucide-react";
import { db } from "@/server/db";
import { Heading, Card, Badge } from "@/components/ui";
export default async function Page() {
  const projects = await db.project.findMany({
    where: {
      OR: [{ moduleId: null }, { module: { status: "PUBLISHED", course: { published: true } } }],
    },
  });
  return (
    <>
      <Heading
        title="Learn it. Then make it real."
        description="Practical projects that turn concepts into something you can show."
      />
      <div className="grid grid-3">
        {projects.map((p) => (
          <Card key={p.id}>
            <div className="row between">
              <Blocks size={30} className="accent" />
              <Badge>{p.level}</Badge>
            </div>
            <h2 style={{ marginTop: 25 }}>{p.title}</h2>
            <p>{p.description}</p>
            <div className="tags">
              {p.technologies.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
            <p className="tiny">
              About {p.hours} hours · {p.xp} XP on approval
            </p>
            <Link className="button secondary" href={`/projects/${p.slug}`}>
              Explore project
            </Link>
          </Card>
        ))}
      </div>
    </>
  );
}
