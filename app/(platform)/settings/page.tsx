import Link from "next/link";
import { pageUser } from "@/server/session";
import { Heading, Card } from "@/components/ui";
import { ProfileForm } from "@/features/profile/profile-form";
import { profileData } from "@/features/profile/profile-data";
import { ActionButton } from "@/components/action-button";
import { AccountControls } from "@/features/profile/account-controls";
export default async function Page() {
  const user = await pageUser();
  return (
    <>
      <Heading
        title="Your space. Your preferences."
        description="Keep your goals and privacy settings up to date."
      />
      <div className="grid grid-2">
        <Card>
          <ProfileForm initial={profileData(user)} />
        </Card>
        <div className="stack" style={{ alignContent: "start" }}>
          <Card>
            <AccountControls />
          </Card>
          <Card>
            <h2>Account</h2>
            <p>{user.email}</p>
            <p className="tiny">
              Email {user.emailVerified ? "verified" : "verification pending. Check your inbox."}
            </p>
            <Link href="/forgot-password" className="button secondary">
              Reset password
            </Link>
          </Card>
          <Card>
            <h2>Tutor history</h2>
            <p className="tiny">
              Conversations are saved only when you opt in. You can remove all saved conversations
              below.
            </p>
            <ActionButton
              action="conversations-delete"
              body={{}}
              variant="danger"
              confirm="Delete all your saved tutor conversations?"
            >
              Delete saved conversations
            </ActionButton>
          </Card>
          {user.profile?.publicProfile && (
            <Card>
              <Link href={`/profile/${user.id}`} className="text-link">
                View your public profile
              </Link>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
