import { aiRequest, boundedBody, privateJSON } from "@/server/ai-http";
import { interactiveTutor } from "@/server/interactive-tutor";
export async function POST(request: Request) {
  return aiRequest(request, async (userId) =>
    privateJSON(
      await interactiveTutor(
        userId,
        JSON.parse((await boundedBody(request, 8000)).toString("utf8")),
      ),
    ),
  );
}
