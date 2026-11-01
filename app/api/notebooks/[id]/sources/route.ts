import { z } from "zod";
import { aiRequest, boundedBody, privateJSON } from "@/server/ai-http";
import { ingestSource, ownNotebook, removeSource, renameSource } from "@/server/notebooks";
type Context = { params: Promise<{ id: string }> };
export const runtime = "nodejs";
export async function POST(request: Request, context: Context) {
  return aiRequest(request, async (userId) => {
    const { id } = await context.params;
    await ownNotebook(userId, id);
    const name = decodeURIComponent(request.headers.get("x-file-name") ?? "");
    const provenance = decodeURIComponent(request.headers.get("x-source-url") ?? "");
    const bytes = await boundedBody(request, 2000000);
    return privateJSON(
      await ingestSource(
        userId,
        id,
        name,
        request.headers.get("content-type") ?? "",
        bytes,
        provenance,
      ),
      201,
    );
  });
}
export async function PATCH(request: Request, context: Context) {
  return aiRequest(request, async (userId) => {
    const data = z
      .object({
        sourceId: z.string().min(1).max(120),
        title: z.string().trim().min(1).max(120),
      })
      .strict()
      .parse(JSON.parse((await boundedBody(request, 1000)).toString("utf8")));
    return privateJSON(
      await renameSource(userId, (await context.params).id, data.sourceId, data.title),
    );
  });
}
export async function DELETE(request: Request, context: Context) {
  return aiRequest(request, async (userId) => {
    const data = z
      .object({ sourceId: z.string().min(1).max(120) })
      .strict()
      .parse(JSON.parse((await boundedBody(request, 1000)).toString("utf8")));
    return privateJSON(await removeSource(userId, (await context.params).id, data.sourceId));
  });
}
