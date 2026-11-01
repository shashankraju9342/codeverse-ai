import Link from "next/link";
import { CheckCircle2, LockKeyhole, Circle } from "lucide-react";
import { db } from "@/server/db";
import { getUser } from "@/server/session";
import { Heading, Card, Badge } from "@/components/ui";
export default async function Page() {
  const user = await getUser();
  const paths = await db.learningPath.findMany({
    include: {
      courses: {
        orderBy: { position: "asc" },
        include: { course: { include: { enrollments: { where: { userId: user?.id ?? "" } } } } },
      },
    },
  });
  return (
    <>
      <Heading
        title="Give your curiosity a direction."
        description="Recommended sequences that connect the foundations. You can still explore courses independently."
      />
      <div className="grid grid-3">
        {paths.map((p) => (
          <Card key={p.id}>
            <Badge tone="violet">{p.courses.length} stages</Badge>
            <h2 style={{ marginTop: 20 }}>{p.title}</h2>
            <p className="tiny">{p.description}</p>
            <div className="skill-tree">
              {p.courses.map((pc, i) => {
                const completed = !!pc.course.enrollments[0]?.completedAt;
                const unlocked = i === 0 || !!p.courses[i - 1].course.enrollments[0]?.completedAt;
                return (
                  <div key={pc.id}>
                    {i > 0 && <div className="skill-connector" />}
                    <div className="skill-node">
                      <div>
                        <Link className="tiny" href={`/courses/${pc.course.slug}`}>
                          {pc.course.title}
                        </Link>
                        {!unlocked && (
                          <p className="tiny" style={{ margin: "5px 0 0" }}>
                            Path milestone requires stage {i}
                          </p>
                        )}
                      </div>
                      {completed ? (
                        <CheckCircle2 size={17} className="green" />
                      ) : unlocked ? (
                        <Circle size={17} className="accent" />
                      ) : (
                        <LockKeyhole size={16} className="muted" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
