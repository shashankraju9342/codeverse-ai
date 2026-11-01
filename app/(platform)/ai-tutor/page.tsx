import { db } from "@/server/db";
import { pageUser } from "@/server/session";
import { Heading, Card } from "@/components/ui";
import { TutorChat } from "@/features/tutor/tutor-chat";
import type { TutorMessage } from "@/services/ai";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ context?: string }>;
}) {
  const user = await pageUser();
  const { context = "" } = await searchParams;
  const history = await db.conversation.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return (
    <>
      <Heading
        eyebrow="Codeverse learning assistant"
        title="Think it through, together."
        description={`Conversation history is ${user.profile?.saveConversations ? "enabled" : "off"}. Change this in your privacy settings.`}
      />
      <Card>
        <TutorChat
          context={context}
          connected={!!process.env.AI_API_KEY && !!process.env.AI_MODEL}
          history={history.map((h) => ({
            id: h.id,
            title: h.title,
            messages: h.messages as unknown as TutorMessage[],
          }))}
        />
      </Card>
    </>
  );
}
