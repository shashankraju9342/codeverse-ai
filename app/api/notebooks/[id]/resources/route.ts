import { z } from "zod";
import { aiRequest, boundedBody, privateJSON } from "@/server/ai-http";
import { ownNotebook } from "@/server/notebooks";
import { db } from "@/server/db";
import { assert } from "@/server/errors";
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  return aiRequest(request, async (userId) => {
    const { id } = await context.params;
    await ownNotebook(userId, id);
    const data = z
      .object({ resourceId: z.string().min(1).max(120) })
      .strict()
      .parse(JSON.parse((await boundedBody(request, 1000)).toString("utf8")));
    assert(
      (await db.studyResource.deleteMany({ where: { id: data.resourceId, notebookId: id } })).count,
      "Resource not found.",
      404,
    );
    return privateJSON({ deleted: true });
  });
}
