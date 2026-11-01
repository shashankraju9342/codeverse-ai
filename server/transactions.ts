import { Prisma } from "@prisma/client";
import { db } from "./db";
import { AppError } from "./errors";
import { activityDay, levelForXP, streakAfter } from "@/lib/learning";
export type Tx = Prisma.TransactionClient;
export async function transaction<T>(fn: (tx: Tx) => Promise<T>) {
  for (let i = 0; i < 6; i++) {
    try {
      return await db.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 15000,
      });
    } catch (e) {
      const raw =
        e instanceof Prisma.PrismaClientKnownRequestError
          ? (e.meta as
              | { code?: string; driverAdapterError?: { cause?: { originalCode?: string } } }
              | undefined)
          : undefined;
      const sqlState = raw?.code ?? raw?.driverAdapterError?.cause?.originalCode;
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        (e.code === "P2034" || (e.code === "P2010" && ["40001", "40P01"].includes(sqlState ?? "")))
      ) {
        if (i === 5) throw new AppError(409, "Concurrent update. Reload and retry this operation.");
        await new Promise((resolve) => setTimeout(resolve, 10 * (i + 1)));
        continue;
      }
      throw e;
    }
  }
  throw new Error("Transaction retry limit");
}
export async function grantXP(
  tx: Tx,
  userId: string,
  event: string,
  reference: string,
  amount: number,
) {
  await touchActivity(tx, userId);
  const existing = await tx.xPTransaction.findUnique({
    where: { userId_event_reference: { userId, event, reference } },
  });
  if (existing) return false;
  await tx.xPTransaction.create({ data: { userId, event, reference, amount } });
  const profile = await tx.profile.upsert({ where: { userId }, create: { userId }, update: {} });
  const day = activityDay();
  const totalXP = profile.totalXP + amount;
  await tx.profile.update({
    where: { userId },
    data: {
      totalXP,
      currentLevel: levelForXP(totalXP),
      streak: streakAfter(profile.lastActivityDay, profile.streak, day),
      lastActivityDay: day,
    },
  });
  return true;
}
export async function touchActivity(tx: Tx, userId: string) {
  const p = await tx.profile.upsert({ where: { userId }, create: { userId }, update: {} });
  const day = activityDay();
  const streak = streakAfter(p.lastActivityDay, p.streak, day);
  if (p.lastActivityDay !== day)
    await tx.profile.update({ where: { userId }, data: { streak, lastActivityDay: day } });
  if (streak >= 7) await award(tx, userId, "seven-day-streak");
  if (streak >= 30) await award(tx, userId, "thirty-day-streak");
}
export async function award(tx: Tx, userId: string, achievementId: string) {
  if (!(await tx.achievement.findUnique({ where: { id: achievementId } }))) return;
  const exists = await tx.userAchievement.findUnique({
    where: { userId_achievementId: { userId, achievementId } },
  });
  if (exists) return;
  await tx.userAchievement.create({ data: { userId, achievementId } });
  await tx.notification.create({
    data: {
      userId,
      title: "Achievement unlocked: " + achievementId.replaceAll("-", " "),
      href: "/achievements",
    },
  });
}
