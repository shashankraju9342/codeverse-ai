import { z } from "zod";
import { isSourceOverviewRequest } from "@/lib/study-intent";
import { db } from "./db";
import { assert } from "./errors";
import { transaction, type Tx } from "./transactions";
import {
  studyKinds,
  retrieveEvidence,
  splitSource,
  studyOutputSchema,
  type SourceChunk,
  type Evidence,
} from "@/lib/ai-workspace";
import { extractDocument } from "@/services/documents";
import {
  generateStudy,
  studyProviderStatus,
  generateEmbedding,
  generateEmbeddings,
} from "@/services/study-provider";
import { aiBudget } from "./ai-http";
import { languageId } from "@/lib/ide/languages";
const id = z.string().min(1).max(120);
export const notebookInput = z
  .object({
    title: z.string().trim().min(1).max(100),
    folder: z.string().trim().max(60).default(""),
    courseId: id.optional(),
    lessonId: id.optional(),
  })
  .strict();
export async function assertStudyContext(
  userId: string,
  courseId?: string | null,
  lessonId?: string | null,
  client: Tx = db,
) {
  if (courseId)
    assert(
      await client.course.findFirst({
        where: { id: courseId, published: true, enrollments: { some: { userId } } },
        select: { id: true },
      }),
      "Course enrollment required.",
      403,
    );
  if (lessonId) {
    assert(courseId, "A lesson must belong to a course.");
    assert(
      await client.lesson.findFirst({
        where: { id: lessonId, status: "PUBLISHED", module: { courseId, status: "PUBLISHED" } },
        select: { id: true },
      }),
      "Lesson unavailable.",
      403,
    );
  }
}
export async function ownNotebook(userId: string, notebookId: string, client: Tx = db) {
  const notebook = await client.studyNotebook.findFirst({
    where: { id: id.parse(notebookId), userId },
  });
  assert(notebook, "Notebook not found.", 404);
  await assertStudyContext(userId, notebook.courseId, notebook.lessonId, client);
  return notebook;
}
export async function createNotebook(userId: string, raw: unknown) {
  const data = notebookInput.parse(raw);
  return transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
    await assertStudyContext(userId, data.courseId, data.lessonId, tx);
    assert(
      (await tx.studyNotebook.count({ where: { userId } })) < 30,
      "Notebook limit reached (30).",
      409,
    );
    const notebook = await tx.studyNotebook.create({ data: { ...data, userId } });
    if (data.lessonId) {
      const lesson = await tx.lesson.findUniqueOrThrow({ where: { id: data.lessonId } });
      assert(lesson.content.length <= 200000, "Lesson too large to import.");
      await tx.studySource.create({
        data: {
          notebookId: notebook.id,
          title: lesson.title,
          kind: "lesson",
          provenance: `Course lesson: ${lesson.id}`,
          status: "READY",
          bytes: Buffer.byteLength(lesson.content),
          chunks: splitSource(lesson.content),
        },
      });
    }
    return notebook;
  });
}
export async function listNotebooks(userId: string) {
  return db.studyNotebook.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 30,
    select: {
      id: true,
      title: true,
      folder: true,
      courseId: true,
      lessonId: true,
      updatedAt: true,
      _count: { select: { sources: true, resources: true } },
    },
  });
}
export async function getNotebook(userId: string, notebookId: string) {
  const notebook = await ownNotebook(userId, notebookId);
  const [sources, resources] = await Promise.all([
    db.studySource.findMany({ where: { notebookId }, orderBy: { createdAt: "asc" } }),
    db.studyResource.findMany({ where: { notebookId }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  return { ...notebook, sources, resources };
}
export async function notebookExample(
  userId: string,
  notebookId: string,
  resourceId: string,
  block: string,
  example: string,
) {
  await ownNotebook(userId, notebookId);
  const resource = await db.studyResource.findFirst({
    where: { id: id.parse(resourceId), notebookId },
  });
  assert(resource, "Study resource not found.", 404);
  const index = z.coerce.number().int().min(0).max(23).parse(block);
  const exampleIndex = z.coerce.number().int().min(0).max(100).parse(example);
  const content = studyOutputSchema.parse(resource.content);
  const matches = [
    ...(content.blocks[index]?.text ?? "").matchAll(/```([\w+#-]*)\r?\n([\s\S]*?)```/g),
  ];
  const match = matches[exampleIndex];
  assert(match && languageId(match[1]), "Supported code example not found.", 404);
  return { language: match[1], code: match[2].trim(), title: "Study Notebook Example", web: false };
}
export async function updateNotebook(userId: string, notebookId: string, raw: unknown) {
  const data = z
    .object({ title: z.string().trim().min(1).max(100), folder: z.string().trim().max(60) })
    .strict()
    .parse(raw);
  await ownNotebook(userId, notebookId);
  return db.studyNotebook.update({ where: { id: notebookId }, data });
}
export async function deleteNotebook(userId: string, notebookId: string) {
  // Ownership alone permits removal even after enrollment was revoked.
  const result = await db.studyNotebook.deleteMany({ where: { id: notebookId, userId } });
  assert(result.count, "Notebook not found.", 404);
  return { deleted: true };
}
export async function duplicateNotebook(userId: string, notebookId: string) {
  return transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
    const original = await ownNotebook(userId, notebookId, tx);
    assert(
      (await tx.studyNotebook.count({ where: { userId } })) < 30,
      "Notebook limit reached (30).",
      409,
    );
    const sources = await tx.studySource.findMany({
      where: { notebookId: original.id },
      orderBy: { createdAt: "asc" },
    });
    assert(
      !sources.some((source) => source.status === "PROCESSING"),
      "Wait for source processing before duplicating.",
      409,
    );
    const copy = await tx.studyNotebook.create({
      data: {
        userId,
        title: `${original.title} (Copy)`.slice(0, 100),
        folder: original.folder,
        courseId: original.courseId,
        lessonId: original.lessonId,
      },
    });
    for (const s of sources) {
      await tx.studySource.create({
        data: {
          notebookId: copy.id,
          title: s.title,
          kind: s.kind,
          provenance: s.provenance,
          status: s.status,
          bytes: s.bytes,
          chunks: s.chunks ?? [],
          error: s.error,
        },
      });
    }
    return copy;
  });
}
export async function renameSource(
  userId: string,
  notebookId: string,
  sourceId: string,
  rawTitle: string,
) {
  const title = z.string().trim().min(1).max(120).parse(rawTitle);
  await ownNotebook(userId, notebookId);
  const updated = await db.studySource.updateMany({
    where: { id: sourceId, notebookId },
    data: { title },
  });
  assert(updated.count > 0, "Source not found.", 404);
  return { id: sourceId, title };
}
export async function ingestSource(
  userId: string,
  notebookId: string,
  name: string,
  mime: string,
  bytes: Buffer,
  provenance = "",
) {
  z.string().trim().min(1).max(120).parse(name);
  z.string().max(2000).parse(provenance);
  if (provenance) {
    const url = new URL(provenance);
    assert(
      ["https:", "http:"].includes(url.protocol) && !url.username && !url.password,
      "Invalid source URL.",
    );
  }
  const source = await transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
    await ownNotebook(userId, notebookId, tx);
    assert(
      (await tx.studySource.count({
        where: {
          notebook: { userId },
          status: "PROCESSING",
          createdAt: { gte: new Date(Date.now() - 180000) },
        },
      })) < 2,
      "Two documents are already processing. Wait before uploading more.",
      429,
    );
    await tx.$queryRaw`SELECT id FROM "StudyNotebook" WHERE id=${notebookId} FOR UPDATE`;
    assert(
      (await tx.studySource.count({ where: { notebookId } })) < 20,
      "Source limit reached (20).",
      409,
    );
    return tx.studySource.create({
      data: {
        notebookId,
        title: name,
        kind: name.toLowerCase().endsWith(".pdf")
          ? "pdf"
          : name.toLowerCase().endsWith(".docx")
            ? "docx"
            : "text",
        provenance,
        bytes: bytes.length,
      },
    });
  });
  try {
    const chunks = await extractDocument(name, mime, bytes);
    let enrichedChunks = chunks;
    try {
      const embeddings = await generateEmbeddings(chunks.map((c) => c.text));
      enrichedChunks = chunks.map((c, i) => ({
        ...c,
        ...(embeddings[i] ? { embedding: embeddings[i]! } : {}),
      }));
    } catch {
      // Retain base chunks if embedding generation encounters errors
    }
    return await db.studySource.update({
      where: { id: source.id },
      data: { chunks: enrichedChunks, status: "READY" },
    });
  } catch {
    return db.studySource.update({
      where: { id: source.id },
      data: {
        status: "ERROR",
        error:
          "Could not process this file. Use UTF-8 text/Markdown up to 200 KB, DOCX up to 2 MB, or an unencrypted text PDF up to 2 MB / 80 pages. Scanned PDFs need OCR.",
      },
    });
  }
}
export async function removeSource(userId: string, notebookId: string, sourceId: string) {
  return transaction(async (tx) => {
    await ownNotebook(userId, notebookId, tx);
    await tx.$queryRaw`SELECT id FROM "StudyNotebook" WHERE id=${notebookId} FOR UPDATE`;
    assert(
      (await tx.studySource.deleteMany({ where: { id: sourceId, notebookId } })).count,
      "Source not found.",
      404,
    );
    // Resources contain quoted source text. Remove derived copies on source deletion.
    await tx.studyResource.deleteMany({ where: { notebookId } });
    return { deleted: true };
  });
}
export const studyRequest = z
  .object({
    kind: z.enum([...studyKinds, "search"]),
    question: z.string().trim().min(1).max(2000),
    level: z.enum(["beginner", "intermediate", "advanced", "exam-prep"]),
    sourceIds: z.array(id).min(1).max(20),
  })
  .strict();
export async function studyNotebook(
  userId: string,
  notebookId: string,
  raw: unknown,
  signal: AbortSignal,
) {
  const input = studyRequest.parse(raw);
  await ownNotebook(userId, notebookId);
  const sourceIds = [...new Set(input.sourceIds)];
  const sources = await db.studySource.findMany({
    where: { notebookId, id: { in: sourceIds }, status: "READY" },
  });
  assert(sources.length === sourceIds.length, "Some selected sources are unavailable.", 409);
  const evidence: Evidence[] = sources.flatMap((s) =>
    (s.chunks as unknown as SourceChunk[]).map((chunk) => ({
      ...chunk,
      sourceId: s.id,
      title: s.title,
    })),
  );
  const overview =
    !["chat", "search"].includes(input.kind) || isSourceOverviewRequest(input.question);
  let questionEmbedding: number[] | null = null;
  if (!overview && input.kind !== "search" && evidence.some((chunk) => chunk.embedding?.length)) {
    try {
      questionEmbedding = await generateEmbedding(input.question, signal);
    } catch {
      // Graceful fallback to lexical ranking
    }
  }
  const isChat = input.kind === "chat";
  const selected = retrieveEvidence(evidence, input.question, overview, questionEmbedding);
  if (input.kind === "search") return { evidence: selected };
  await aiBudget(userId, "study");
  // Focused answers use the top matches; summaries retain the full overview sample.
  const evidenceForGeneration = isChat && !overview ? selected.slice(0, 10) : selected;
  const content = await generateStudy(
    input.kind,
    input.question,
    input.level,
    evidenceForGeneration,
    signal,
  );
  signal.throwIfAborted();
  return transaction(async (tx) => {
    await ownNotebook(userId, notebookId, tx);
    await tx.$queryRaw`SELECT id FROM "StudyNotebook" WHERE id=${notebookId} FOR UPDATE`;
    assert(
      (await tx.studySource.count({
        where: { notebookId, id: { in: sourceIds }, status: "READY" },
      })) === sourceIds.length,
      "Sources changed while generating. Please retry.",
      409,
    );
    assert(
      (await tx.studyResource.count({ where: { notebookId } })) < 100,
      "Resource limit reached (100). Delete an old resource.",
      409,
    );
    return tx.studyResource.create({
      data: {
        notebookId,
        kind: input.kind,
        question: input.question,
        level: input.level,
        provider: `${studyProviderStatus().provider} · ${studyProviderStatus().model}`,
        content,
      },
    });
  });
}
