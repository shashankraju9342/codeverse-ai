import { aiRequest, boundedBody, privateJSON } from "@/server/ai-http";
import { studyNotebook } from "@/server/notebooks";
export const maxDuration = 60;
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return aiRequest(request, async (userId) =>
    privateJSON(
      await studyNotebook(
        userId,
        (await context.params).id,
        JSON.parse((await boundedBody(request, 6000)).toString("utf8")),
        request.signal,
      ),
    ),
  );
}
