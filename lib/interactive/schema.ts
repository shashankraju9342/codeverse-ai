import { z } from "zod";

const text = z.string().min(1).max(8000);
const id = z.string().regex(/^[a-z][a-z0-9-]{0,99}$/);
const base = { id, title: text };
const hints = z.tuple([text, text, text]);
const assessment = { exerciseId: id, required: z.boolean(), hints };
const testCase = z
  .object({
    name: text,
    stdin: z.string().max(10000),
    expected: z.string().max(8000),
    hidden: z.boolean(),
  })
  .strict();
const code = {
  ...base,
  ...assessment,
  language: z.enum(["python", "java", "c", "cpp"]),
  prompt: text,
  starterCode: z.string().max(30000),
  tests: z.array(testCase).min(2).max(12),
};
export const traceFrameSchema = z
  .object({
    line: z.number().int().positive(),
    iteration: z.number().int().min(-1),
    variables: z.record(
      z.string(),
      z.union([z.string(), z.number(), z.boolean(), z.array(z.number())]),
    ),
    output: z.array(z.string()),
    explanation: text,
  })
  .strict();
export const simulationStepSchema = z
  .object({
    operation: text,
    explanation: text,
    elements: z.array(z.union([z.string(), z.number()])),
    pointers: z.record(z.string(), z.union([z.string(), z.number()])),
    highlight: z.number().int().optional(),
    error: text.optional(),
  })
  .strict();

export const visualSimulationBlockSchema = z
  .object({
    ...base,
    type: z.literal("VISUAL_SIMULATION"),
    kind: z.enum(["STACK", "QUEUE", "ARRAY_SEARCH"]),
    capacity: z.number().int().positive().optional(),
    initialElements: z.array(z.union([z.string(), z.number()])),
    steps: z.array(simulationStepSchema).min(1).max(50),
  })
  .strict();

export const blockSchema = z.discriminatedUnion("type", [
  z
    .object({
      ...base,
      type: z.literal("CONCEPT"),
      text,
      narration: z.literal("NOT_RECORDED").optional(),
    })
    .strict(),
  z
    .object({
      ...base,
      type: z.literal("CODE_TRACE"),
      language: text,
      code: text,
      frames: z.array(traceFrameSchema).min(1).max(300),
    })
    .strict(),
  z.object({ ...code, type: z.literal("CODE_CHALLENGE") }).strict(),
  z.object({ ...code, type: z.literal("DEBUG_CHALLENGE") }).strict(),
  z
    .object({
      ...base,
      ...assessment,
      type: z.literal("OUTPUT_PREDICTION"),
      prompt: text,
      code: text,
      acceptedAnswers: z.array(text).min(1),
    })
    .strict(),
  z
    .object({
      ...base,
      ...assessment,
      type: z.literal("KNOWLEDGE_CHECK"),
      prompt: text,
      options: z.array(text).min(2).max(8),
      acceptedAnswers: z.array(text).length(1),
    })
    .strict(),
  z.object({ ...base, type: z.literal("AI_TUTOR_PANEL"), text }).strict(),
  visualSimulationBlockSchema,
  // Explicit extension contracts; no simulated functionality or mastery credit.
  z
    .object({
      ...base,
      type: z.literal("GUIDED_PROJECT_STEP"),
      availability: z.literal("UNSUPPORTED"),
      description: text,
    })
    .strict(),
]);
export const interactiveSchema = z
  .object({
    schemaVersion: z.literal(1),
    version: z.number().int().positive(),
    status: z.enum(["DRAFT", "REVIEW", "PUBLISHED"]),
    title: text,
    blocks: z.array(blockSchema).min(1).max(30),
  })
  .strict()
  .superRefine((lesson, ctx) => {
    const ids = new Set<string>();
    const exercises = new Set<string>();
    for (const block of lesson.blocks) {
      if (ids.has(block.id)) ctx.addIssue({ code: "custom", message: "Duplicate block ID" });
      ids.add(block.id);
      if ("exerciseId" in block) {
        if (exercises.has(block.exerciseId))
          ctx.addIssue({ code: "custom", message: "Duplicate checkpoint" });
        exercises.add(block.exerciseId);
      }
      if (
        "tests" in block &&
        (!block.tests.some((t) => t.hidden) || !block.tests.some((t) => !t.hidden))
      )
        ctx.addIssue({ code: "custom", message: "Code assessments need public and hidden tests" });
      if (
        block.type === "CODE_TRACE" &&
        block.frames.some((f) => f.line > block.code.split("\n").length)
      )
        ctx.addIssue({ code: "custom", message: "Trace line outside source" });
      if (block.type === "KNOWLEDGE_CHECK" && !block.options.includes(block.acceptedAnswers[0]))
        ctx.addIssue({ code: "custom", message: "Answer must be an option" });
    }
    if (!lesson.blocks.some((b) => "required" in b && b.required))
      ctx.addIssue({ code: "custom", message: "At least one assessed checkpoint is required" });
  });
export type InteractiveLesson = z.infer<typeof interactiveSchema>;
export type Block = InteractiveLesson["blocks"][number];
export type AssessmentBlock = Extract<Block, { exerciseId: string }>;
export type CodeBlock = Extract<Block, { tests: unknown }>;
export type TraceFrame = z.infer<typeof traceFrameSchema>;
export type SimulationStep = z.infer<typeof simulationStepSchema>;
export type VisualSimulationBlock = z.infer<typeof visualSimulationBlockSchema>;

// This explicit DTO is the only interactive content passed into client components.
export function publicLesson(lesson: InteractiveLesson) {
  return {
    schemaVersion: lesson.schemaVersion,
    version: lesson.version,
    status: lesson.status,
    title: lesson.title,
    blocks: lesson.blocks.map((block) => {
      if ("tests" in block) {
        const { tests, ...safe } = block;
        return {
          ...safe,
          examples: tests
            .filter((t) => !t.hidden)
            .map((t) => ({ name: t.name, stdin: t.stdin, expected: t.expected })),
        };
      }
      if ("acceptedAnswers" in block) {
        const { acceptedAnswers: _private, ...safe } = block;
        void _private;
        return safe;
      }
      return block;
    }),
  };
}
export type PublicLesson = ReturnType<typeof publicLesson>;
export type PublicBlock = PublicLesson["blocks"][number];
export type Checkpoint = {
  blockId: string;
  mastered: boolean;
  attempts: number;
  source: string;
  answer: string;
  feedback: string;
  evaluation?: Evaluation;
};
export type LessonState = { lesson: PublicLesson; checkpoints: Checkpoint[]; preview: boolean };
export type TestOutcome = {
  name: string;
  passed: boolean;
  status: string;
  expected?: string;
  actual?: string;
};
export type Evaluation = { passed: boolean; outcomes: TestOutcome[]; feedback: string };
