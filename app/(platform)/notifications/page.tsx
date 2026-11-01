import Link from "next/link";
import { db } from "@/server/db";
import { pageUser } from "@/server/session";
import { Heading, Card, Empty, Badge } from "@/components/ui";
import { ActionButton } from "@/components/action-button";
import { formatDate } from "@/lib/utils";
export default async function Page() {
  const user = await pageUser();
  const items = await db.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <>
      <Heading title="Updates from your universe." />
      {!user.profile?.notificationsEnabled ? (
        <Empty
          title="Notifications are turned off."
          description="You can enable them in your preferences."
          href="/settings"
          label="Open settings"
        />
      ) : items.length ? (
        <Card>
          {items.map((n) => (
            <div className="list-row" key={n.id}>
              <div>
                <Link href={n.href}>
                  <h3>{n.title}</h3>
                </Link>
                <p>{formatDate(n.createdAt)}</p>
              </div>
              {n.read ? (
                <Badge>Read</Badge>
              ) : (
                <ActionButton action="notification" body={{ id: n.id }} variant="secondary">
                  Mark read
                </ActionButton>
              )}
            </div>
          ))}
        </Card>
      ) : (
        <Empty
          title="You’re all caught up."
          description="Achievements, certificates and test results will appear here."
        />
      )}
    </>
  );
}
