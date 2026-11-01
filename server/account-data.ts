import { verifyPassword } from "better-auth/crypto";
import { db } from "./db";
import { assert } from "./errors";
import { transaction } from "./transactions";
type Page = { take: number; orderBy: { id: "asc" }; cursor?: { id: string }; skip?: number };

// Explicit collection allowlist: auth secrets and exam answer keys are never exported.
export async function* accountExport(userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      image: true,
      role: true,
      createdAt: true,
      updatedAt: true,
      profile: true,
    },
  });
  assert(user, "Account not found", 404);
  yield `{"schemaVersion":1,"exportedAt":${JSON.stringify(new Date())},"account":${JSON.stringify(user)}`;
  const collections = {
    studyNotebooks: (p: Page) => db.studyNotebook.findMany({ where: { userId }, ...p }),
    studySources: (p: Page) => db.studySource.findMany({ where: { notebook: { userId } }, ...p }),
    studyResources: (p: Page) =>
      db.studyResource.findMany({ where: { notebook: { userId } }, ...p }),
    codingAssistantHistory: (p: Page) =>
      db.codingAssistantRun.findMany({
        where: { userId },
        select: { id: true, prompt: true, status: true, result: true, createdAt: true },
        ...p,
      }),
    codingProjects: (p: Page) => db.codingProject.findMany({ where: { userId }, ...p }),
    enrollments: (p: Page) => db.enrollment.findMany({ where: { userId }, ...p }),
    learningProgress: (p: Page) => db.lessonProgress.findMany({ where: { userId }, ...p }),
    exerciseSubmissions: (p: Page) => db.exerciseSubmission.findMany({ where: { userId }, ...p }),
    quizAttempts: (p: Page) => db.quizAttempt.findMany({ where: { userId }, ...p }),
    practiceAttempts: (p: Page) => db.gateQuestionAttempt.findMany({ where: { userId }, ...p }),
    examAttempts: (p: Page) =>
      db.gateTestAttempt.findMany({
        where: { userId },
        select: {
          id: true,
          testId: true,
          answers: true,
          reviewIds: true,
          visitedIds: true,
          version: true,
          startedAt: true,
          expiresAt: true,
          submittedAt: true,
          submissionReason: true,
          score: true,
          maxScore: true,
          result: true,
        },
        ...p,
      }),
    mastery: (p: Page) => db.gateTopicMastery.findMany({ where: { userId }, ...p }),
    bookmarks: (p: Page) => db.gateBookmark.findMany({ where: { userId }, ...p }),
    mistakes: (p: Page) => db.gateMistake.findMany({ where: { userId }, ...p }),
    studyPlans: (p: Page) => db.gateStudyPlan.findMany({ where: { userId }, ...p }),
    studyTasks: (p: Page) => db.gateStudyTask.findMany({ where: { plan: { userId } }, ...p }),
    notes: (p: Page) => db.userNote.findMany({ where: { userId }, ...p }),
    projects: (p: Page) => db.projectSubmission.findMany({ where: { userId }, ...p }),
    reviews: (p: Page) => db.review.findMany({ where: { userId }, ...p }),
    certificates: (p: Page) => db.certificate.findMany({ where: { userId }, ...p }),
    rewards: (p: Page) => db.xPTransaction.findMany({ where: { userId }, ...p }),
    achievements: (p: Page) => db.userAchievement.findMany({ where: { userId }, ...p }),
    notifications: (p: Page) => db.notification.findMany({ where: { userId }, ...p }),
    conversations: (p: Page) => db.conversation.findMany({ where: { userId }, ...p }),
    events: (p: Page) => db.analyticsEvent.findMany({ where: { userId }, ...p }),
    reports: (p: Page) => db.questionReport.findMany({ where: { userId }, ...p }),
    sessions: (p: Page) =>
      db.session.findMany({
        where: { userId },
        select: {
          id: true,
          createdAt: true,
          updatedAt: true,
          expiresAt: true,
          ipAddress: true,
          userAgent: true,
        },
        ...p,
      }),
    linkedAccounts: (p: Page) =>
      db.account.findMany({
        where: { userId },
        select: { id: true, providerId: true, createdAt: true, updatedAt: true },
        ...p,
      }),
    subscriptions: (p: Page) =>
      db.subscription.findMany({
        where: { userId },
        select: { id: true, provider: true, status: true, expiresAt: true },
        ...p,
      }),
  };
  for (const [name, query] of Object.entries(collections)) {
    yield `,${JSON.stringify(name)}:[`;
    let cursor: string | undefined;
    let first = true;
    do {
      const rows = await query({
        take: 250,
        orderBy: { id: "asc" },
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      for (const row of rows) {
        yield `${first ? "" : ","}${JSON.stringify(row)}`;
        first = false;
      }
      if (rows.length < 250) break;
      cursor = rows.at(-1)!.id;
    } while (true);
    yield "]";
  }
  yield "}";
}

export async function deleteAccount(userId: string, password: string, confirmation: string) {
  assert(confirmation === "DELETE MY ACCOUNT", "Type DELETE MY ACCOUNT to confirm.");
  assert(
    typeof password === "string" && password.length >= 10 && password.length <= 128,
    "Enter your current password.",
  );
  const credential = await db.account.findFirst({ where: { userId, providerId: "credential" } });
  assert(
    credential?.password && (await verifyPassword({ hash: credential.password, password })),
    "Current password is incorrect. Password-based reauthentication is required.",
    403,
  );
  return transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
    const current = await tx.user.findUnique({ where: { id: userId } });
    assert(current, "Account not found", 404);
    // Roles with administrative responsibilities require an operator-reviewed handover.
    assert(
      current.role === "STUDENT",
      "Staff accounts require an operator-reviewed deletion request.",
      403,
    );
    const unchanged = await tx.account.findUnique({ where: { id: credential.id } });
    assert(
      unchanged?.password === credential.password,
      "Credentials changed. Sign in again before deletion.",
      409,
    );
    assert(
      (await tx.auditLog.count({ where: { userId } })) === 0,
      "This account has administrative audit records; contact the operator for review.",
      409,
    );
    assert(
      (await tx.subscription.count({ where: { userId } })) === 0,
      "This account has a billing record; contact the operator for retention review.",
      409,
    );
    // Existing inspected cascades remove sessions, credentials and all learner-owned rows.
    // Verification uses value=userId and has no foreign key. Reviewer IDs are also unlinked.
    await tx.verification.deleteMany({ where: { value: userId } });
    await tx.gateQuestion.updateMany({ where: { reviewerId: userId }, data: { reviewerId: null } });
    await tx.user.delete({ where: { id: userId } });
    return { deleted: true };
  });
}
