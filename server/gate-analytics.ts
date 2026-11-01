import { db } from "./db";
import { summarizeResults, type ResultRow } from "@/lib/gate";
import { performanceTrend } from "@/lib/gate-analytics";

export async function gateAnalytics(userId: string) {
  return db.$transaction(
    async (tx) => {
      const attempts = await tx.gateQuestionAttempt.findMany({
        where: { userId },
        include: { question: { include: { topic: { include: { subject: true } } } } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      });
      const tests = await tx.gateTestAttempt.findMany({
        where: { userId, submittedAt: { not: null } },
        orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
      });
      const mastery = await tx.gateTopicMastery.findMany({
        where: { userId },
        include: { topic: true },
        orderBy: [{ mastery: "asc" }, { topicId: "asc" }],
      });
      const rows = tests.flatMap((test) =>
        Array.isArray(test.result) ? (test.result as unknown as ResultRow[]) : [],
      );
      const group = (field: "subject" | "topic") =>
        [...new Set(rows.map((r) => r[field]))].map((name) => ({
          name,
          ...summarizeResults(rows.filter((r) => r[field] === name)),
        }));
      return {
        attempts,
        tests,
        mastery,
        completedTests: tests.length,
        activeTests: await tx.gateTestAttempt.count({ where: { userId, submittedAt: null } }),
        latestScore: tests.at(-1)?.score ?? null,
        examSummary: summarizeResults(rows),
        subjects: group("subject"),
        topics: group("topic"),
        trend: performanceTrend(attempts, new Date()),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
