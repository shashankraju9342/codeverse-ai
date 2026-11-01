import { aiRequest, boundedBody, privateJSON } from "@/server/ai-http";
import { createNotebook, listNotebooks } from "@/server/notebooks";
import { studyProviderStatus } from "@/services/study-provider";
export async function GET(request: Request) {
  return aiRequest(request, async (userId) =>
    privateJSON({ notebooks: await listNotebooks(userId), integration: studyProviderStatus() }),
  );
}
export async function POST(request: Request) {
  return aiRequest(request, async (userId) =>
    privateJSON(
      await createNotebook(userId, JSON.parse((await boundedBody(request, 5000)).toString("utf8"))),
      201,
    ),
  );
}
