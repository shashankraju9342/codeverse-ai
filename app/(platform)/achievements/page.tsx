import { Orbit, LockKeyhole } from "lucide-react";
import { db } from "@/server/db";
import { pageUser } from "@/server/session";
import { Heading, Card, Badge } from "@/components/ui";
export default async function Page() {
  const user = await pageUser();
  const achievements = await db.achievement.findMany({
    include: { users: { where: { userId: user.id } } },
  });
  return (
    <>
      <Heading
        title="Small wins. Lasting momentum."
        description="A record of the effort you’ve put into your journey."
      />
      <div className="grid grid-3">
        {achievements.map((a) => (
          <Card key={a.id}>
            <div className="row between" style={{ marginBottom: 25 }}>
              <Orbit size={35} className={a.users.length ? "accent" : "muted"} />
              <Badge tone={a.users.length ? "green" : ""}>
                {a.users.length ? (
                  "Unlocked"
                ) : (
                  <span className="row">
                    <LockKeyhole size={12} />
                    To discover
                  </span>
                )}
              </Badge>
            </div>
            <h2>{a.title}</h2>
            <p>{a.description}</p>
          </Card>
        ))}
      </div>
    </>
  );
}
