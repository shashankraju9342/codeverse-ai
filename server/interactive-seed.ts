import { Prisma } from "@prisma/client";
import { db } from "./db";
import { interactivePython } from "../prisma/curriculum/python/control-flow/interactive";

export async function seedInteractivePython(lessonId = "python-control-flow-loops") {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Lesson" WHERE id=${lessonId} FOR UPDATE`;
    const lesson = await tx.lesson.findUniqueOrThrow({ where: { id: lessonId } });
    if (lesson.interactive !== null) return { created: false, lessonId };
    const last = await tx.courseExercise.aggregate({
      where: { lessonId },
      _max: { position: true },
    });
    let position = (last._max.position ?? -1) + 1;
    for (const block of interactivePython.blocks) {
      if (!("exerciseId" in block)) continue;
      await tx.courseExercise.create({
        data: {
          id: block.exerciseId,
          lessonId,
          title: block.title,
          kind: block.type,
          language: "language" in block ? block.language : "text",
          topic: "Control flow",
          statement: block.prompt,
          starterCode: "starterCode" in block ? block.starterCode : "",
          hints: block.hints,
          evaluationMode: "INTERACTIVE",
          required: false,
          explanation: "Assessed by the versioned interactive engine.",
          referenceSolution: "",
          position: position++,
        },
      });
    }
    await tx.lesson.update({
      where: { id: lessonId },
      data: { interactive: interactivePython as Prisma.InputJsonValue },
    });
    return { created: true, lessonId, status: "DRAFT" };
  });
}
