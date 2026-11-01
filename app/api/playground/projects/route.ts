import { db } from "@/server/db";
import { saveCodingProject, deleteCodingProject } from "@/server/ide";
import { ideRequest, ideResponse } from "@/server/ide-http";
import { z } from "zod";
export async function GET() {
  return ideRequest(null, async (user) =>
    ideResponse(
      await db.codingProject.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
        take: 40,
      }),
    ),
  );
}
export async function POST(request: Request) {
  return ideRequest(request, async (user, body) =>
    ideResponse(await saveCodingProject(user.id, body)),
  );
}
export async function DELETE(request: Request) {
  return ideRequest(request, async (user, body) => {
    const b = z
      .object({ id: z.string().max(120), version: z.number().int().nonnegative() })
      .strict()
      .parse(body);
    return ideResponse(await deleteCodingProject(user.id, b.id, b.version));
  });
}
