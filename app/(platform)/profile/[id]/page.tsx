import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { Heading, Card, Badge } from "@/components/ui";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await db.user.findFirst({
    where: { id, profile: { publicProfile: true } },
    select: {
      name: true,
      profile: true,
      achievements: { include: { achievement: true } },
      enrollments: {
        where: { completedAt: { not: null } },
        include: { course: { select: { title: true, skills: true } } },
      },
    },
  });
  if (!user) notFound();
  return (
    <>
      <Heading
        eyebrow="Public learner profile"
        title={user.name}
        description={user.profile?.bio || "A Codeverse explorer."}
      />
      <div className="grid grid-2">
        <Card>
          <h2>Learning milestones</h2>
          <p>
            Level {user.profile?.currentLevel} · {user.profile?.totalXP} XP
          </p>
          {user.achievements.map((a) => (
            <Badge key={a.id} tone="violet">
              {a.achievement.title}
            </Badge>
          ))}
        </Card>
        <Card>
          <h2>Completed courses</h2>
          {user.enrollments.length ? (
            user.enrollments.map((e) => (
              <div className="list-row" key={e.id}>
                <div>
                  <h3>{e.course.title}</h3>
                  <p>{e.course.skills.join(" · ")}</p>
                </div>
              </div>
            ))
          ) : (
            <p>No completed courses shared yet.</p>
          )}
        </Card>
      </div>
    </>
  );
}
