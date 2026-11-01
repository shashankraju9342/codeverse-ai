import type { Profile } from "@prisma/client";
export function profileData(user: { name: string; profile: Profile | null }) {
  return {
    name: user.name,
    bio: user.profile?.bio ?? "",
    goals: user.profile?.goals ?? [],
    experience: user.profile?.experience ?? "Beginner",
    dailyMinutes: user.profile?.dailyMinutes ?? 30,
    targetYear: user.profile?.targetYear ?? 2027,
    targetScore: user.profile?.targetScore ?? 65,
    publicProfile: user.profile?.publicProfile ?? false,
    leaderboardVisible: user.profile?.leaderboardVisible ?? false,
    saveConversations: user.profile?.saveConversations ?? false,
    notificationsEnabled: user.profile?.notificationsEnabled ?? true,
  };
}
