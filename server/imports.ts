import { createHash } from "node:crypto";
import { db } from "./db";
import { questionSchema } from "./validation";
import { transaction } from "./transactions";
import { assert } from "./errors";
export const questionHash = (text: string) =>
  createHash("sha256").update(text.toLowerCase().replace(/\s+/g, " ").trim()).digest("hex");
export async function validateImport(rows: unknown[]) {
  assert(rows.length > 0 && rows.length <= 200, "Import between 1 and 200 questions at a time.");
  const seen = new Set<string>();
  const identities = new Set<string>();
  const results = [];
  for (const [index, row] of rows.entries()) {
    const parsed = questionSchema.safeParse(row);
    if (!parsed.success) {
      results.push({
        index,
        valid: false,
        error: parsed.error.issues.map((i) => i.message).join(" "),
      });
      continue;
    }
    const q = parsed.data;
    const normalizedHash = questionHash(q.text);
    const topic = await db.gateTopic.findUnique({
      where: { id: q.topicId },
      include: { subject: true },
    });
    const sourceIdentity =
      q.sourceLabel === "OFFICIAL"
        ? `${topic?.subject.branchId}:${q.year}:${q.paperSet}:${q.questionNumber}`
        : null;
    const duplicate =
      seen.has(normalizedHash) ||
      (sourceIdentity && identities.has(sourceIdentity)) ||
      (await db.gateQuestion.findFirst({
        where: { OR: [{ normalizedHash }, ...(sourceIdentity ? [{ sourceIdentity }] : [])] },
      }));
    seen.add(normalizedHash);
    if (sourceIdentity) identities.add(sourceIdentity);
    results.push({
      index,
      valid: !!topic && !duplicate,
      error: !topic
        ? "Unknown topic"
        : duplicate
          ? "Duplicate question (text or source identity)"
          : null,
      data: { ...q, normalizedHash, sourceIdentity },
    });
  }
  return results;
}
export async function importQuestions(userId: string, rows: unknown[]) {
  const results = await validateImport(rows);
  assert(
    results.every((r) => r.valid),
    "Resolve all invalid and duplicate rows before importing.",
  );
  return transaction(async (tx) => {
    for (const r of results) {
      if (!r.data) continue;
      await tx.gateQuestion.create({
        data: {
          ...r.data,
          reviewerId: r.data.status === "VERIFIED" ? userId : null,
          reviewedAt: r.data.status === "VERIFIED" ? new Date() : null,
        },
      });
    }
    await tx.auditLog.create({
      data: {
        userId,
        action: "IMPORT",
        entity: "GateQuestion",
        entityId: `batch:${results.length}`,
      },
    });
    return { count: results.length };
  });
}
