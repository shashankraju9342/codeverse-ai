import { z } from "zod";

export const safeFile = z.string().regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,79}$/);
export const fileMap = z
  .record(safeFile, z.string().max(60000))
  .refine(
    (files) =>
      Object.keys(files).length > 0 &&
      Object.keys(files).length <= 8 &&
      new TextEncoder().encode(JSON.stringify(files)).length <= 180000,
    "Workspace exceeds the eight-file / 180 KB limit.",
  );
export const codingActions = [
  "Generate",
  "Explain",
  "Fix",
  "Refactor",
  "Optimize",
  "Tests",
  "Documentation",
  "Review",
] as const;
export const codingInput = z
  .object({
    id: z.string().uuid(),
    projectId: z.string().max(120).optional(),
    action: z.enum(codingActions),
    prompt: z.string().trim().min(1).max(4000),
    language: z.string().max(40),
    file: safeFile,
    files: fileMap,
    selection: z.string().max(60000).default(""),
    diagnostics: z.string().max(12000).default(""),
    history: z
      .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(6000) }))
      .max(6)
      .default([]),
  })
  .strict()
  .refine((v) => Object.hasOwn(v.files, v.file), "Active file missing.")
  .refine(
    (v) => !v.selection || v.files[v.file].includes(v.selection),
    "Selection is not in the active file.",
  );
export const proposalSchema = z
  .object({
    explanation: z.string().min(1).max(20000),
    changes: z
      .array(
        z
          .object({ file: safeFile, before: z.string().max(60000), after: z.string().max(60000) })
          .strict(),
      )
      .max(8),
  })
  .strict();
export type CodeProposal = z.infer<typeof proposalSchema>;
export function validateProposal(raw: unknown, files: Record<string, string>) {
  const proposal = proposalSchema.parse(raw);
  const names = new Set<string>();
  for (const change of proposal.changes) {
    if (
      names.has(change.file) ||
      !Object.hasOwn(files, change.file) ||
      files[change.file] !== change.before
    )
      throw new Error("Proposal does not match the submitted workspace.");
    names.add(change.file);
  }
  fileMap.parse({
    ...files,
    ...Object.fromEntries(proposal.changes.map((c) => [c.file, c.after])),
  });
  return proposal;
}
export function applyProposal(files: Record<string, string>, proposal: CodeProposal, undo = false) {
  for (const c of proposal.changes) {
    if (!Object.hasOwn(files, c.file) || files[c.file] !== (undo ? c.after : c.before))
      throw new Error("The file changed. Review a fresh proposal before applying or undoing.");
  }
  return fileMap.parse({
    ...files,
    ...Object.fromEntries(proposal.changes.map((c) => [c.file, undo ? c.before : c.after])),
  });
}

export type SourceChunk = { id: string; text: string; location: string; embedding?: number[] };
export type Evidence = SourceChunk & { sourceId: string; title: string };
export const studyKinds = [
  "chat",
  "summary",
  "detailed-summary",
  "revision-notes",
  "glossary",
  "study-guide",
  "flashcards",
  "quiz",
  "practice",
  "comparison",
  "study-plan",
  "formula-sheet",
  "faq",
  "exam-prep",
  "audio-overview",
] as const;
export const explanationLevels = ["beginner", "intermediate", "advanced", "exam-prep"] as const;
export type ExplanationLevel = (typeof explanationLevels)[number];
const citation = z
  .object({
    sourceId: z.string().max(120),
    chunkId: z.string().max(40),
    quote: z.string().min(12).max(1800),
  })
  .strict();
export const studyOutputSchema = z
  .object({
    insufficient: z.boolean(),
    blocks: z.array(z.object({ text: z.string().min(1).max(5000), citation })).max(24),
    cards: z
      .array(z.object({ front: z.string().max(600), back: z.string().max(2000), citation }))
      .max(20),
    quiz: z
      .array(
        z.object({
          question: z.string().max(800),
          options: z.array(z.string().max(500)).length(4),
          correct: z.number().int().min(0).max(3),
          explanation: z.string().max(2000),
          citation,
        }),
      )
      .max(16),
    audioOverview: z
      .object({
        title: z.string().max(300),
        script: z.string().max(20000),
      })
      .optional(),
  })
  .strict();
export type StudyOutput = z.infer<typeof studyOutputSchema>;
// Never read an independently generated script, including from older saved resources.
export function groundedAudioScript(value: StudyOutput) {
  return value.insufficient ? "" : value.blocks.map((block) => block.text).join("\n\n");
}
export function validateStudyOutput(raw: unknown, evidence: Evidence[]) {
  const value = studyOutputSchema.parse(raw);
  const items = [...value.blocks, ...value.cards, ...value.quiz];
  if ((value.insufficient && items.length) || (!value.insufficient && !items.length))
    throw new Error("Invalid grounded response.");
  if (
    value.audioOverview &&
    (!value.blocks.length ||
      value.insufficient ||
      value.audioOverview.script !== groundedAudioScript(value))
  )
    throw new Error("Audio must use the cited answer blocks verbatim.");
  for (const { citation: c } of items) {
    const found = evidence.find((e) => e.sourceId === c.sourceId && e.id === c.chunkId);
    if (!found || !found.text.includes(c.quote))
      throw new Error("Unverifiable citation. No answer was saved.");
  }
  return value;
}
export function splitSource(text: string, page?: number): SourceChunk[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const result: SourceChunk[] = [];
  let buffer = "",
    start = 1;
  function flush(end: number) {
    if (buffer.trim())
      result.push({
        id: `${page ?? 0}-${result.length}`,
        text: buffer.trim(),
        location: page ? `Page ${page}` : `Lines ${start}–${end}`,
      });
    buffer = "";
  }
  lines.forEach((line, index) => {
    if (buffer.length + line.length > 1800) {
      flush(index);
      start = index + 1;
    }
    // Long single lines are bounded without losing text.
    for (let offset = 0; offset < line.length; offset += 1800) {
      if (offset) {
        flush(index + 1);
        start = index + 1;
      }
      buffer += line.slice(offset, offset + 1800);
    }
    buffer += "\n";
  });
  flush(lines.length);
  return result;
}
export function cosineSimilarity(a?: number[] | null, b?: number[] | null): number {
  if (!a || !b || a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    const ai = a[i];
    const bi = b[i];
    dot += ai * bi;
    magA += ai * ai;
    magB += bi * bi;
  }
  const denominator = Math.sqrt(magA) * Math.sqrt(magB);
  if (denominator === 0) return 0;
  const sim = dot / denominator;
  return Math.max(-1, Math.min(1, sim));
}

export function hybridScore(
  lexical: number,
  semantic: number,
  hasSemantic: boolean,
  alpha = 0.65,
): number {
  if (!hasSemantic) return lexical;
  const normLexical = Math.min(1, lexical / 3);
  const normSemantic = Math.max(0, Math.min(1, semantic));
  return Number((alpha * normSemantic + (1 - alpha) * normLexical).toFixed(6));
}

export function selectOverviewEvidence(evidence: Evidence[], limit = 24) {
  const groups = new Map<string, Evidence[]>();
  for (const entry of evidence)
    groups.set(entry.sourceId, [...(groups.get(entry.sourceId) ?? []), entry]);
  const values = [...groups.values()];
  const quotas = values.map(() => 0);
  let remaining = Math.min(limit, evidence.length);
  while (remaining > 0) {
    for (let i = 0; i < values.length && remaining > 0; i++) {
      if (quotas[i] < values[i].length) {
        quotas[i]++;
        remaining--;
      }
    }
  }
  // Spread each document's quota from beginning to end, then interleave sources.
  const selected = values.map((group, i) =>
    Array.from(
      { length: quotas[i] },
      (_, j) => group[quotas[i] === 1 ? 0 : Math.round((j * (group.length - 1)) / (quotas[i] - 1))],
    ),
  );
  const result: Evidence[] = [];
  for (let i = 0; result.length < Math.min(limit, evidence.length); i++) {
    for (const group of selected) if (group[i]) result.push(group[i]);
  }
  return result;
}

export function retrieveEvidence(
  evidence: Evidence[],
  question: string,
  overview = false,
  questionEmbedding?: number[] | null,
) {
  if (overview) return selectOverviewEvidence(evidence);
  const words = [...new Set(question.toLowerCase().match(/[\p{L}\p{N}+#]{3,}/gu) ?? [])];
  const ranked = evidence
    .map((e, i) => {
      const lexical = words.reduce((sum, w) => sum + (e.text.toLowerCase().includes(w) ? 1 : 0), 0);
      const hasSemantic = Boolean(
        questionEmbedding && questionEmbedding.length > 0 && e.embedding && e.embedding.length > 0,
      );
      const semantic = hasSemantic ? cosineSimilarity(e.embedding, questionEmbedding) : 0;
      const score = hybridScore(lexical, semantic, hasSemantic);
      return { e, i, score, lexical, semantic, hasSemantic };
    })
    .filter((x) => overview || (x.hasSemantic ? x.score > 0.15 || x.lexical > 0 : x.score > 0))
    .sort((a, b) => b.score - a.score || a.i - b.i);
  return ranked.slice(0, 12).map((x) => x.e);
}
