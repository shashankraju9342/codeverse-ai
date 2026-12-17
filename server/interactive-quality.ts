import { Prisma } from "@prisma/client";
import { transaction } from "./transactions";
import { assert } from "./errors";
import { canManage } from "@/lib/learning";
import { interactiveSchema } from "@/lib/interactive/schema";

/** Deliberate, audited release; seeding never publishes an overlay. */
export async function changeInteractiveStatus(
  userId: string,
  lessonId: string,
  status: "DRAFT" | "REVIEW" | "PUBLISHED",
) {
  return transaction(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    assert(canManage(user.role), "Administrator access is required.", 403);
    await tx.$queryRaw`SELECT id FROM "Lesson" WHERE id=${lessonId} FOR UPDATE`;
    const lesson = await tx.lesson.findUniqueOrThrow({
      where: { id: lessonId },
      include: { exercises: true, module: { include: { course: true } } },
    });
    const definition = interactiveSchema.parse(lesson.interactive);
    if (status === "PUBLISHED") {
      assert(definition.status === "REVIEW", "Send the interactive lesson for review first.");
      assert(
        lesson.status === "PUBLISHED" &&
          lesson.module.status === "PUBLISHED" &&
          lesson.module.course.published,
        "Publish the parent curriculum through its existing review process first.",
      );
      for (const block of definition.blocks) {
        assert(!("availability" in block), "Remove unsupported blocks before publishing.");
        if (!("exerciseId" in block)) continue;
        assert(
          lesson.exercises.some(
            (e) => e.id === block.exerciseId && e.evaluationMode === "INTERACTIVE" && !e.required,
          ),
          "Invalid checkpoint binding.",
        );
        assert(
          await tx.exerciseSubmission.findFirst({
            where: {
              userId,
              exerciseId: block.exerciseId,
              contentVersion: definition.version,
              status: "PASSED",
              evaluation: { path: ["preview"], equals: true },
            },
          }),
          "Verify every checkpoint in preview before publishing.",
        );
      }
    }
    await tx.lesson.update({
      where: { id: lessonId },
      data: { interactive: { ...definition, status } as Prisma.InputJsonValue },
    });
    await tx.auditLog.create({
      data: { userId, action: `INTERACTIVE_${status}`, entity: "Lesson", entityId: lessonId },
    });
    return { lessonId, status };
  });
}
