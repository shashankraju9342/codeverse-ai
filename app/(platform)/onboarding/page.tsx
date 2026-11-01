import { pageUser } from "@/server/session";
import { Heading, Card } from "@/components/ui";
import { ProfileForm } from "@/features/profile/profile-form";
import { profileData } from "@/features/profile/profile-data";
export default async function Page() {
  const user = await pageUser();
  return (
    <div style={{ maxWidth: 800, margin: "auto" }}>
      <Heading
        eyebrow="Make this universe yours"
        title="Where do you want to go?"
        description="Choose a direction. You can change your goals at any time."
      />
      <Card>
        <ProfileForm initial={profileData(user)} onboarding />
      </Card>
    </div>
  );
}
