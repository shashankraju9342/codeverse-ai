import { Prisma, type GateTestAttempt } from "@prisma/client";
import { db } from "./db";
import { assert } from "./errors";
import { transaction, grantXP, award, touchActivity, type Tx } from "./transactions";
import {
  scoreAnswer,
  calculateMastery,
  revisionDays,
  type Answer,
  type ScoringQuestion,
} from "@/lib/gate";
import { XP } from "@/lib/learning";
export type SnapshotQuestion = ScoringQuestion & {
  id: string;
  text: string;
  options: string[];
  explanation: string;
  topicId: string;
  topic: string;
  subject: string;
  difficulty: string;
  sourceLabel: string;
};
export type TestAnswers = Record<string, { answer: Answer; timeSeconds: number }>;
export function publicQuestion(q: SnapshotQuestion) {
  const {
    correctOptions: _a,
    numericAnswer: _b,
    numericTolerance: _c,
    explanation: _d,
    ...safe
  } = q;
  void _a;
  void _b;
  void _c;
  void _d;
  return safe;
}
export function validateAnswer(q: ScoringQuestion & { options?: string[] }, answer: Answer) {
  if (answer === null) return;
  if (q.type === "NAT")
    assert(typeof answer === "number" && Number.isFinite(answer), "Enter a valid number.");
  else {
    assert(Array.isArray(answer), "Select an option.");
    assert(
      answer.every((n) => Number.isInteger(n) && n >= 0 && n < (q.options?.length ?? 4)),
      "Invalid option.",
    );
    if (q.type === "MCQ") assert(answer.length <= 1, "Choose one option.");
  }
}
async function recordAnswer(
  tx: Tx,
  userId: string,
  q: SnapshotQuestion,
  answer: Answer,
  timeSeconds: number,
  requestId: string,
  mode: string,
) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
  const previous = await tx.gateQuestionAttempt.findUnique({
    where: { userId_requestId: { userId, requestId } },
  });
  if (previous) {
    assert(
      previous.questionId === q.id,
      "This submission identifier belongs to another question.",
      409,
    );
    return previous;
  }
  validateAnswer(q, answer);
  const result = scoreAnswer(q, answer);
  assert(result.attempted, "Choose or enter an answer before submitting.");
  const attempt = await tx.gateQuestionAttempt.create({
    data: {
      userId,
      questionId: q.id,
      requestId,
      answer: answer as Prisma.InputJsonValue,
      correct: result.correct,
      marks: result.marks,
      timeSeconds,
      mode,
    },
  });
  await touchActivity(tx, userId);
  const old = await tx.gateTopicMastery.findUnique({
    where: { userId_topicId: { userId, topicId: q.topicId } },
  });
  const attempted = (old?.attempted ?? 0) + 1;
  const correct = (old?.correct ?? 0) + (result.correct ? 1 : 0);
  const averageTime = ((old?.averageTime ?? 0) * (old?.attempted ?? 0) + timeSeconds) / attempted;
  const revisionCount = result.correct
    ? Math.max(1, (old?.revisionCount ?? 0) + (!old || old.nextRevisionAt <= new Date() ? 1 : 0))
    : 0;
  // Latest answers to distinct questions prevent repeated memorized answers from
  // manufacturing evidence, while a successful retry can improve mastery.
  const evidence = await tx.gateQuestionAttempt.findMany({
    where: { userId, question: { topicId: q.topicId } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    distinct: ["questionId"],
    take: 20,
  });
  const data = {
    attempted,
    correct,
    averageTime,
    mastery: calculateMastery(
      evidence.filter((a) => a.correct).length,
      evidence.length,
      evidence.reduce((sum, a) => sum + a.timeSeconds, 0) / evidence.length,
    ),
    confidence: Math.min(evidence.length / 20, 1),
    lastPracticed: new Date(),
    revisionCount,
    nextRevisionAt:
      result.correct && old && old.nextRevisionAt > new Date()
        ? old.nextRevisionAt
        : new Date(Date.now() + revisionDays(result.correct, revisionCount) * 86400000),
  };
  await tx.gateTopicMastery.upsert({
    where: { userId_topicId: { userId, topicId: q.topicId } },
    create: { userId, topicId: q.topicId, ...data },
    update: data,
  });
  if (!result.correct)
    await tx.gateMistake.upsert({
      where: { userId_questionId: { userId, questionId: q.id } },
      create: { userId, questionId: q.id },
      update: { count: { increment: 1 }, understood: false },
    });
  if (result.correct) await grantXP(tx, userId, "GATE_CORRECT", q.id, XP.GATE_CORRECT);
  await award(tx, userId, "gate-beginner");
  return attempt;
}
export async function practiceAnswer(
  userId: string,
  questionId: string,
  answer: Answer,
  timeSeconds: number,
  requestId: string,
) {
  const q = await db.gateQuestion.findFirst({
    where: { id: questionId, status: "VERIFIED" },
    include: { topic: { include: { subject: true } } },
  });
  assert(q, "Question not found", 404);
  return transaction(async (tx) => {
    const result = await recordAnswer(
      tx,
      userId,
      { ...q, topic: q.topic.name, subject: q.topic.subject.name },
      answer,
      timeSeconds,
      requestId,
      "PRACTICE",
    );
    return {
      ...result,
      correctOptions: q.correctOptions,
      numericAnswer: q.numericAnswer,
      explanation: q.explanation,
    };
  });
}
export async function startTest(userId: string, testId: string) {
  const expired = await db.gateTestAttempt.findFirst({
    where: { userId, testId, submittedAt: null, expiresAt: { lte: new Date() } },
  });
  if (expired) return finalizeExpiredAttempt(userId, expired.id);
  return transaction(async (tx) => {
    const running = await tx.gateTestAttempt.findFirst({
      where: { userId, testId, submittedAt: null },
      orderBy: { startedAt: "desc" },
    });
    if (running) return running;
    const test = await tx.gateTest.findFirst({
      where: { id: testId, published: true },
      include: {
        questions: {
          orderBy: { position: "asc" },
          include: { question: { include: { topic: { include: { subject: true } } } } },
        },
      },
    });
    assert(test, "Test not found", 404);
    assert(
      test.questions.length > 0 && test.questions.every((x) => x.question.status === "VERIFIED"),
      "This test is not ready for attempts.",
    );
    const snapshot: SnapshotQuestion[] = test.questions.map(({ question: q }) => ({
      id: q.id,
      text: q.text,
      type: q.type,
      marks: q.marks,
      negativeMarks: q.negativeMarks,
      correctOptions: q.correctOptions,
      numericAnswer: q.numericAnswer,
      numericTolerance: q.numericTolerance,
      options: q.options,
      explanation: q.explanation,
      topicId: q.topicId,
      topic: q.topic.name,
      subject: q.topic.subject.name,
      difficulty: q.difficulty,
      sourceLabel: q.sourceLabel,
    }));
    return tx.gateTestAttempt.create({
      data: {
        userId,
        testId,
        snapshot: snapshot as unknown as Prisma.InputJsonValue,
        expiresAt: new Date(Date.now() + test.durationMinutes * 60000),
      },
    });
  }).catch(async (error) => {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const active = await db.gateTestAttempt.findFirst({
        where: { userId, testId, submittedAt: null },
      });
      if (active) return active;
    }
    throw error;
  });
}
export async function saveTest(
  userId: string,
  id: string,
  answers: TestAnswers,
  reviewIds: string[],
  expectedVersion?: number,
  visitedIds?: string[],
) {
  return transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "GateTestAttempt" WHERE id = ${id} AND "userId" = ${userId} FOR UPDATE`;
    const attempt = await tx.gateTestAttempt.findFirst({ where: { id, userId } });
    assert(attempt, "Attempt not found", 404);
    assert(!attempt.submittedAt, "This test is already submitted.", 409);
    assert(
      expectedVersion === undefined || expectedVersion === attempt.version,
      "This attempt changed in another tab. Reload to restore the latest saved answers.",
      409,
    );
    const qs = attempt.snapshot as unknown as SnapshotQuestion[];
    for (const [qid, response] of Object.entries(answers)) {
      const q = qs.find((q) => q.id === qid);
      assert(q, "Unknown question");
      validateAnswer(q, response.answer);
      assert(
        Number.isInteger(response.timeSeconds) &&
          response.timeSeconds >= 0 &&
          response.timeSeconds <= 10800,
        "Invalid answering time.",
      );
    }
    assert(
      reviewIds.every((id) => qs.some((q) => q.id === id)),
      "Unknown review question",
    );
    assert(
      (visitedIds ?? []).every((id) => qs.some((q) => q.id === id)),
      "Unknown visited question",
    );
    // Test the database clock at the actual write, including time spent waiting for locks.
    const visited = [...new Set([...(visitedIds ?? attempt.visitedIds), ...Object.keys(answers)])];
    const updated = await tx.$queryRaw<GateTestAttempt[]>`
      UPDATE "GateTestAttempt" SET answers = ${JSON.stringify(answers)}::jsonb,
        "reviewIds" = ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify([...new Set(reviewIds)])}::jsonb)),
        "visitedIds" = ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(visited)}::jsonb)),
        version = version + 1
      WHERE id = ${id} AND "userId" = ${userId} AND version = ${attempt.version}
        AND "submittedAt" IS NULL AND "expiresAt" > clock_timestamp()
      RETURNING *`;
    assert(
      updated.length === 1,
      "Time has expired or this attempt changed. Reload your saved answers.",
      409,
    );
    return updated[0];
  });
}
export async function submitTest(userId: string, id: string) {
  return finalizeTest(userId, id, false);
}
export async function finalizeExpiredAttempt(userId: string, id: string) {
  return finalizeTest(userId, id, true);
}
async function finalizeTest(userId: string, id: string, expiredOnly: boolean) {
  return transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "GateTestAttempt" WHERE id = ${id} AND "userId" = ${userId} FOR UPDATE`;
    const attempt = await tx.gateTestAttempt.findFirst({ where: { id, userId } });
    assert(attempt, "Attempt not found", 404);
    if (attempt.submittedAt) return attempt;
    const [{ now }] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    const expired = attempt.expiresAt <= now;
    if (expiredOnly && !expired) return attempt;
    const qs = attempt.snapshot as unknown as SnapshotQuestion[];
    const answers = attempt.answers as unknown as TestAnswers;
    const result = [];
    for (const q of qs) {
      const response = answers[q.id] ?? { answer: null, timeSeconds: 0 };
      const score = scoreAnswer(q, response.answer);
      if (score.attempted)
        await recordAnswer(
          tx,
          userId,
          q,
          response.answer,
          response.timeSeconds,
          `${id}:${q.id}`,
          "EXAM",
        );
      result.push({
        id: q.id,
        subject: q.subject,
        topic: q.topic,
        type: q.type,
        difficulty: q.difficulty,
        timeSeconds: response.timeSeconds,
        ...score,
      });
    }
    const score = result.reduce((sum, r) => sum + r.marks, 0);
    const maxScore = qs.reduce((sum, q) => sum + q.marks, 0);
    const updated = await tx.gateTestAttempt.update({
      where: { id },
      data: {
        submittedAt: now,
        submissionReason: expired ? "EXPIRED" : "MANUAL",
        score,
        maxScore,
        result,
      },
    });
    await grantXP(tx, userId, "TEST", id, XP.TEST);
    await tx.notification.create({
      data: { userId, title: "Your test analysis is ready", href: `/gate/results/${id}` },
    });
    return updated;
  });
}
