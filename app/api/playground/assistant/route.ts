import { z } from "zod";
import { aiRequest, boundedBody, privateJSON } from "@/server/ai-http";
import { cancelCodingRun, startCodingRun } from "@/server/coding-assistant";
import { cursorStatus } from "@/services/cursor";
import { db } from "@/server/db";
export const runtime = "nodejs";
export const maxDuration = 180;
export async function GET(request: Request) {
  return aiRequest(request, async (userId) =>
    privateJSON({
      ...cursorStatus(),
      history: await db.codingAssistantRun.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, prompt: true, status: true, result: true, createdAt: true },
      }),
    }),
  );
}
export async function POST(request: Request) {
  return aiRequest(request, async (userId) =>
    startCodingRun(
      userId,
      JSON.parse((await boundedBody(request)).toString("utf8")),
      request.signal,
    ),
  );
}
export async function DELETE(request: Request) {
  return aiRequest(request, async (userId) => {
    const { id } = z
      .object({ id: z.string().uuid() })
      .strict()
      .parse(JSON.parse((await boundedBody(request, 1000)).toString("utf8")));
    return privateJSON(await cancelCodingRun(userId, id));
  });
}
