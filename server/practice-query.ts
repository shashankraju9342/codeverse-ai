import { Prisma } from "@prisma/client";
import { db } from "./db";
import { selectAdaptive } from "@/lib/adaptive";
export async function practiceQuestions(
  userId: string,
  p: Record<string, string | undefined>,
  smart = false,
  daily = false,
) {
  const where: Prisma.GateQuestionWhereInput = {
    status: "VERIFIED",
    topic: { subject: { branchId: "CS" }, ...(p.subject ? { subjectId: p.subject } : {}) },
    ...(p.question ? { id: p.question } : {}),
    ...(p.topic ? { topicId: p.topic } : {}),
    ...(["MCQ", "MSQ", "NAT"].includes(p.type ?? "")
      ? { type: p.type as "MCQ" | "MSQ" | "NAT" }
      : {}),
    ...(p.difficulty ? { difficulty: p.difficulty } : {}),
    ...(p.source ? { sourceLabel: p.source } : {}),
    ...(p.year && Number.isInteger(Number(p.year)) ? { year: Number(p.year) } : {}),
    ...(p.status === "bookmarked"
      ? { bookmarks: { some: { userId } } }
      : p.status === "incorrect"
        ? { mistakes: { some: { userId, understood: false } } }
        : p.status === "unattempted"
          ? { attempts: { none: { userId } } }
          : p.status === "attempted"
            ? { attempts: { some: { userId } } }
            : {}),
  };
  let pool = await db.gateQuestion.findMany({
    where,
    include: {
      topic: { include: { subject: true, mastery: { where: { userId } } } },
      attempts: { where: { userId }, orderBy: { createdAt: "desc" }, take: 1 },
      bookmarks: { where: { userId } },
      mistakes: { where: { userId, understood: false } },
    },
    orderBy: { id: "asc" },
  });
  if (p.status === "correct") pool = pool.filter((q) => q.attempts[0]?.correct);
  const total = pool.length;
  const page = Math.max(1, Math.min(Math.ceil(total / 20) || 1, Math.floor(Number(p.page)) || 1));
  let reasons = new Map<string, string>();
  if (smart) {
    const selected = selectAdaptive(
      pool.map((q) => ({
        ...q,
        mastery: q.topic.mastery[0]?.mastery,
        due: !!q.topic.mastery[0] && q.topic.mastery[0].nextRevisionAt <= new Date(),
        wrong: q.mistakes.length > 0,
        recent:
          !!q.attempts[0]?.correct && q.attempts[0].createdAt.getTime() > Date.now() - 3 * 86400000,
        unseen: !q.attempts.length,
      })),
      Math.min(50, Number(p.count) || 10),
    );
    reasons = new Map(selected.map((q) => [q.id, q.reason]));
    pool = selected;
  } else if (daily && pool.length) {
    const offset = Math.floor(Date.now() / 86400000) % pool.length;
    pool = [...pool.slice(offset), ...pool.slice(0, offset)].slice(0, 5);
  } else pool = pool.slice((page - 1) * 20, page * 20);
  return {
    total,
    page,
    questions: pool.map((q) => ({
      id: q.id,
      text: q.text,
      type: q.type,
      options: q.options,
      marks: q.marks,
      negativeMarks: q.negativeMarks,
      topic: q.topic.name,
      subject: q.topic.subject.name,
      sourceLabel: q.sourceLabel,
      sourceName: q.sourceName,
      sourceUrl: q.sourceUrl,
      year: q.year,
      paperSet: q.paperSet,
      questionNumber: q.questionNumber,
      difficulty: q.difficulty,
      reason: reasons.get(q.id),
    })),
    bookmarks: pool.filter((q) => q.bookmarks.length).map((q) => q.id),
  };
}
