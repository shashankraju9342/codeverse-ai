import { z } from "zod";
import { db } from "./db";
import { assert } from "./errors";
import { interactiveAccess } from "./interactive-learning";
import { aiBudget } from "./ai-http";
import { consumeLimit } from "./rate-limit";
import { remoteTutor } from "@/services/ai";

const requestSchema = z
  .object({
    lessonId: z.string().max(120),
    blockId: z.string().max(100),
    level: z.number().int().min(1).max(3),
    question: z.string().max(1000),
    useAI: z.boolean(),
  })
  .strict();
const explanations = {
  boundary:
    "Which comparison admits a request equal to the remaining capacity? Test equality separately from a request that is too large.",
  state:
    "Does rejected input change your state? Write down capacity immediately before and after each branch.",
  count:
    "Are you counting accepted items or adding their sizes? Give those two quantities different names.",
  syntax:
    "Check the colon after for/if/else and indent each branch consistently. Start at the first reported error line.",
  empty_pop:
    "Did a closing bracket arrive when the stack was already empty? Ensure the stack is not empty before inspecting top or calling pop().",
  remaining_open:
    "If the loop finishes without an error, could there still be unclosed opening brackets? The stack must be completely empty for the string to be valid.",
  bracket_mismatch:
    "Check whether each closing bracket matches its corresponding opening bracket type: ')' with '(', ']' with '[', and '}' with '{'.",
};
export async function interactiveTutor(userId: string, raw: unknown) {
  const input = requestSchema.parse(raw);
  const { definition } = await interactiveAccess(userId, input.lessonId);
  const block = definition.blocks.find((b) => b.id === input.blockId);
  assert(block && "exerciseId" in block, "Checkpoint not found", 404);
  assert(
    (await consumeLimit(`interactive-tutor:${userId}`, { window: 60, max: 12 })).allowed,
    "Please wait a minute. The local hints remain available.",
    429,
  );
  const latest = await db.exerciseSubmission.findFirst({
    where: { userId, exerciseId: block.exerciseId, contentVersion: definition.version },
    orderBy: { createdAt: "desc" },
  });
  const source = latest?.source ?? "";
  const question = input.question.toLowerCase();
  let category: keyof typeof explanations | undefined = /syntax|indent|colon/.test(question)
    ? "syntax"
    : /empty|underflow/.test(question) || (source.includes(".pop()") && !/if\s+(?:len\()?\w+/.test(source))
      ? "empty_pop"
    : /remaining|leftover|unclosed/.test(question)
      ? "remaining_open"
    : /pair|mismatch|type/.test(question)
      ? "bracket_mismatch"
    : /<\s*remaining/.test(source)
      ? "boundary"
      : /count|sum/.test(question)
        ? "count"
        : undefined;
  let provider = "Approved hints";
  if (input.useAI && process.env.AI_API_KEY && process.env.AI_MODEL) {
    try {
      await aiBudget(userId, "interactive-tutor");
      const reply = await remoteTutor.reply(
        [
          {
            role: "user",
            content: JSON.stringify({
              question: input.question,
              source: source.slice(0, 12000),
              feedback: latest?.feedback,
            }),
          },
        ],
        `Classify the likely misconception for ${block.title}. Task: ${block.prompt}. Return exactly one label: boundary, state, count, syntax, empty_pop, remaining_open, bracket_mismatch, none. Never return code or a solution.`,
        "Misconception classification",
      );
      if (Object.hasOwn(explanations, reply.trim()))
        category = reply.trim() as keyof typeof explanations;
      provider = "AI-assisted hint selection";
    } catch {
      provider = "Approved hints · AI unavailable or request budget reached";
    }
  }
  // Only public task/learner work goes to the provider. Its prose is never rendered.
  return {
    message: `${block.hints[input.level - 1]}${category ? `\n\n${explanations[category]}` : ""}`,
    provider,
    level: input.level,
  };
}
