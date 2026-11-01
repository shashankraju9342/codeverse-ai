import { aiRequest, boundedBody, privateJSON } from "@/server/ai-http";
import { deleteNotebook, getNotebook, updateNotebook } from "@/server/notebooks";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  return aiRequest(request, async (userId) =>
    privateJSON(await getNotebook(userId, (await context.params).id)),
  );
}
export async function PATCH(request: Request, context: Context) {
  return aiRequest(request, async (userId) =>
    privateJSON(
      await updateNotebook(
        userId,
        (await context.params).id,
        JSON.parse((await boundedBody(request, 2000)).toString("utf8")),
      ),
    ),
  );
}
export async function DELETE(request: Request, context: Context) {
  return aiRequest(request, async (userId) =>
    privateJSON(await deleteNotebook(userId, (await context.params).id)),
  );
}
