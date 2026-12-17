import { aiRequest, boundedBody, privateJSON } from "@/server/ai-http";
import { interactiveAction, interactiveState } from "@/server/interactive-learning";
import { z } from "zod";
export async function GET(request: Request) {
  return aiRequest(request, async (userId) => {
    const lessonId = z
      .string()
      .min(1)
      .max(120)
      .parse(new URL(request.url).searchParams.get("lessonId"));
    return privateJSON(await interactiveState(userId, lessonId));
  });
}
export async function POST(request: Request) {
  return aiRequest(request, async (userId) =>
    privateJSON(
      await interactiveAction(
        userId,
        JSON.parse((await boundedBody(request, 150000)).toString("utf8")),
      ),
    ),
  );
}
