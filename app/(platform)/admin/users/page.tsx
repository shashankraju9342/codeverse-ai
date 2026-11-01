import { adminPageUser } from "@/server/session";
import { db } from "@/server/db";
import { pageUser } from "@/server/session";
import { Heading, Card, Badge } from "@/components/ui";
import { ActionButton } from "@/components/action-button";
export default async function Page() {
  await adminPageUser();
  const admin = await pageUser();
  const users = await db.user.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { profile: true },
  });
  return (
    <>
      <Heading
        title="People behind the progress."
        description="Role changes require a super administrator and revoke the affected user’s sessions."
      />
      <Card className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>XP</th>
              <th>Access</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>
                  <Badge>{u.role}</Badge>
                </td>
                <td>{u.profile?.totalXP ?? 0}</td>
                <td>
                  {admin.role === "SUPER_ADMIN" && u.role !== "SUPER_ADMIN" ? (
                    <ActionButton
                      action="admin-role"
                      body={{ id: u.id, role: u.role === "ADMIN" ? "STUDENT" : "ADMIN" }}
                      variant="secondary"
                      confirm={`Change access for ${u.email}?`}
                    >
                      {u.role === "ADMIN" ? "Make student" : "Make admin"}
                    </ActionButton>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
