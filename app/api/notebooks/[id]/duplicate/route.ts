import { aiRequest, privateJSON } from "@/server/ai-http";
import { duplicateNotebook } from "@/server/notebooks";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return aiRequest(request, async (userId) => {
    const { id } = await context.params;
    const duplicated = await duplicateNotebook(userId, id);
    return privateJSON(duplicated, 201);
  });
}

