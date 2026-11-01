import { notFound, redirect } from "next/navigation";
import { pageUser } from "@/server/session";
import { db } from "@/server/db";
import {
  finalizeExpiredAttempt,
  publicQuestion,
  type SnapshotQuestion,
  type TestAnswers,
} from "@/server/gate";
import { ExamPlayer } from "@/features/gate/exam-player";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await pageUser();
  const { id } = await params;
  const attempt = await db.gateTestAttempt.findFirst({
    where: { id, userId: user.id },
    include: { test: true },
  });
  if (!attempt) notFound();
  if (attempt.submittedAt) redirect(`/gate/results/${id}`);
  if (attempt.expiresAt.getTime() <= Date.now()) {
    await finalizeExpiredAttempt(user.id, id);
    redirect(`/gate/results/${id}`);
  }
  return (
    <ExamPlayer
      id={id}
      title={attempt.test.title}
      expiresAt={attempt.expiresAt.toISOString()}
      questions={(attempt.snapshot as unknown as SnapshotQuestion[]).map(publicQuestion)}
      initialAnswers={attempt.answers as unknown as TestAnswers}
      initialReview={attempt.reviewIds}
      initialVisited={attempt.visitedIds}
      initialVersion={attempt.version}
      serverNow={Date.now()}
    />
  );
}
