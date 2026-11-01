import { z } from "zod";
export const answerSchema = z.union([
  z.array(z.number().int().min(0).max(9)).max(10),
  z.number().finite(),
  z.null(),
]);
export const questionSchema = z
  .object({
    topicId: z.string().min(1),
    text: z.string().min(15).max(20000),
    type: z.enum(["MCQ", "MSQ", "NAT"]),
    options: z.array(z.string().min(1).max(3000)).max(10).default([]),
    correctOptions: z.array(z.number().int().min(0).max(9)).default([]),
    numericAnswer: z.number().finite().nullable().default(null),
    numericTolerance: z.number().min(0).max(100).default(0),
    explanation: z.string().min(10).max(15000),
    marks: z.number().min(1).max(2),
    negativeMarks: z.number().min(0).max(2).default(0),
    difficulty: z.enum(["Easy", "Medium", "Hard"]).default("Medium"),
    sourceLabel: z.enum(["PRACTICE", "SAMPLE", "DEMO", "OFFICIAL"]).default("PRACTICE"),
    sourceName: z.string().min(1),
    sourceUrl: z
      .union([z.url({ protocol: /^https?$/ }), z.literal("")])
      .nullable()
      .optional(),
    year: z.number().int().min(1990).max(2100).nullable().default(null),
    paperSet: z.string().nullable().default(null),
    questionNumber: z.number().int().positive().nullable().default(null),
    status: z.enum(["DRAFT", "REVIEW", "VERIFIED", "ARCHIVED"]).default("DRAFT"),
  })
  .superRefine((q, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: "custom", message });
    if (q.type === "NAT" && q.numericAnswer === null) issue("NAT requires a numeric answer.");
    if (
      q.type !== "NAT" &&
      (q.options.length < 2 ||
        q.correctOptions.length === 0 ||
        q.correctOptions.some((n) => n >= q.options.length))
    )
      issue("Provide options and a valid answer key.");
    if (q.type === "MCQ" && q.correctOptions.length !== 1)
      issue("MCQ requires exactly one answer.");
    if (q.type !== "MCQ" && q.negativeMarks !== 0)
      issue("MSQ and NAT must have zero negative marks.");
    if (new Set(q.correctOptions).size !== q.correctOptions.length)
      issue("Duplicate answer options.");
    if (
      q.sourceLabel === "OFFICIAL" &&
      (!q.sourceUrl || !q.year || !q.paperSet || !q.questionNumber)
    )
      issue("Official sources need a URL, year, paper set and question number.");
  });
export const profileSchema = z.object({
  name: z.string().min(2).max(70),
  bio: z.string().max(500).default(""),
  goals: z
    .array(
      z.enum([
        "Coding",
        "AI",
        "Web Development",
        "Data Science",
        "Cloud",
        "Cybersecurity",
        "GATE",
        "Placements",
      ]),
    )
    .max(8),
  experience: z.enum(["Beginner", "Intermediate", "Advanced"]),
  dailyMinutes: z.coerce.number().int().min(15).max(480),
  targetYear: z.coerce.number().int().min(2026).max(2040).optional(),
  targetScore: z.coerce.number().int().min(1).max(100).default(65),
  publicProfile: z.boolean().default(false),
  leaderboardVisible: z.boolean().default(false),
  saveConversations: z.boolean().default(false),
  notificationsEnabled: z.boolean().default(true),
});
