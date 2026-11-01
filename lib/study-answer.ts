import { z } from "zod";
import { type Evidence, validateStudyOutput } from "./ai-workspace";

const citation = z
  .object({
    sourceId: z.string().min(1).max(120),
    chunkId: z.string().min(1).max(40),
    quote: z.string().min(12).max(1800),
  })
  .strict();
const prose = z.string().trim().min(1).max(500);

// The model supplies content; the application owns the answer's layout.
export const studyAnswerSchema = z
  .object({
    insufficient: z.boolean(),
    introduction: z
      .object({ concept: z.string().trim().min(1).max(160), text: prose, citation })
      .strict()
      .nullable(),
    sections: z
      .array(
        z
          .object({
            heading: z.string().trim().min(1).max(100),
            style: z.enum(["bullets", "numbered"]),
            items: z
              .array(z.object({ label: z.string().trim().min(1).max(160), text: prose }).strict())
              .min(1)
              .max(5),
            code: z
              .object({
                language: z.string().regex(/^[\w+#-]{1,30}$/),
                text: z.string().min(1).max(1200),
              })
              .strict()
              .optional(),
            citation,
          })
          .strict(),
      )
      .max(5),
  })
  .strict();

export const studyAnswerJSONSchema = z.toJSONSchema(studyAnswerSchema);
export const studySummarySchema = studyAnswerSchema.extend({
  sections: z
    .array(studyAnswerSchema.shape.sections.element)
    .max(10)
    .describe(
      "Each section covers a distinct key idea or topic across the supplied sources, rather than another aspect of one concept.",
    ),
});
export const studySummaryJSONSchema = z.toJSONSchema(studySummarySchema);

function label(text: string) {
  const cleaned = text
    .replace(/[\r\n*#`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) throw new Error("Missing answer label.");
  return cleaned;
}

function paragraph(text: string) {
  // A section cannot inject extra headings, list markers, or dividers.
  return text.replace(/\*\*/g, "").replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
}

export function parseStudyAnswer(raw: unknown, evidence: Evidence[], overview = false) {
  const answer = (overview ? studySummarySchema : studyAnswerSchema).parse(raw);
  if (answer.insufficient) {
    if (answer.introduction || answer.sections.length)
      throw new Error("Conflicting answer content.");
    return validateStudyOutput({ insufficient: true, blocks: [], cards: [], quiz: [] }, evidence);
  }
  if (!answer.introduction || !answer.sections.length)
    throw new Error("Missing structured answer sections.");
  if (overview && answer.sections.length < Math.min(3, evidence.length))
    throw new Error("A source summary must cover multiple key ideas.");
  const intro = answer.introduction;
  const concept = label(intro.concept);
  const introduction = paragraph(intro.text);
  const conceptIndex = introduction.toLowerCase().indexOf(concept.toLowerCase());
  const opening =
    conceptIndex >= 0
      ? `${introduction.slice(0, conceptIndex)}**${introduction.slice(conceptIndex, conceptIndex + concept.length)}**${introduction.slice(conceptIndex + concept.length)}`
      : `**${concept}**: ${introduction}`;
  return validateStudyOutput(
    {
      insufficient: false,
      blocks: [
        { text: opening, citation: intro.citation },
        ...answer.sections.map((section) => ({
          text: `## ${label(section.heading)}\n${section.items.map((item, index) => `${section.style === "numbered" ? `${index + 1}.` : "-"} **${label(item.label)}**: ${paragraph(item.text)}`).join("\n")}${section.code ? `\n\n\`\`\`${section.code.language}\n${section.code.text}\n\`\`\`` : ""}`,
          citation: section.citation,
        })),
      ],
      cards: [],
      quiz: [],
    },
    evidence,
  );
}
