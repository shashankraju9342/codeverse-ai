import Link from "next/link";
import { db } from "@/server/db";
import { Heading, Card, Empty, Badge } from "@/components/ui";
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "all" } = await searchParams;
  const since =
    tab === "weekly"
      ? new Date(Date.now() - 7 * 86400000)
      : tab === "monthly"
        ? new Date(Date.now() - 30 * 86400000)
        : undefined;
  const users = await db.user.findMany({
    where: { profile: { leaderboardVisible: true } },
    select: {
      id: true,
      name: true,
      profile: true,
      xp: {
        where: {
          ...(since ? { createdAt: { gte: since } } : {}),
          ...(tab === "gate"
            ? { event: { in: ["GATE_CORRECT", "TEST"] } }
            : tab === "projects"
              ? { event: "PROJECT" }
              : tab === "courses"
                ? { event: { in: ["LESSON", "QUIZ", "COURSE", "PERFECT"] } }
                : {}),
        },
        select: { amount: true },
      },
      _count: { select: { achievements: true } },
    },
  });
  const ranked = users
    .map((u) => ({ ...u, score: u.xp.reduce((s, x) => s + x.amount, 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 100);
  return (
    <>
      <Heading
        title="Grow together. Go further."
        description="Celebrate consistent effort. Only learners who opt in appear here."
      />
      <div className="tabs">
        {[
          ["weekly", "Weekly"],
          ["monthly", "Monthly"],
          ["all", "All time"],
          ["gate", "GATE"],
          ["courses", "Courses"],
          ["projects", "Projects"],
        ].map(([v, l]) => (
          <Link key={v} href={`/leaderboard?tab=${v}`} className={v === tab ? "active" : ""}>
            {l}
          </Link>
        ))}
      </div>
      {ranked.length ? (
        <Card className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Learner</th>
                <th>Level</th>
                <th>XP</th>
                <th>Achievements</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((u, i) => (
                <tr key={u.id}>
                  <td>
                    <Badge tone={i < 3 ? "violet" : ""}>#{i + 1}</Badge>
                  </td>
                  <td>
                    {u.profile?.publicProfile ? (
                      <Link href={`/profile/${u.id}`}>{u.name}</Link>
                    ) : (
                      u.name
                    )}
                  </td>
                  <td>{u.profile?.currentLevel}</td>
                  <td>{u.score.toLocaleString()}</td>
                  <td>{u._count.achievements}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : (
        <Empty
          title="The first explorers haven’t opted in yet."
          description="You control whether your name and XP appear on the leaderboard."
          href="/settings"
          label="Manage visibility"
        />
      )}
    </>
  );
}
