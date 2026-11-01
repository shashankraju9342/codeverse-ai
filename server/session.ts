import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { db } from "./db";
import { AppError } from "./errors";
import { canManage } from "@/lib/learning";
export async function getUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user.emailVerified
    ? db.user.findUnique({ where: { id: session.user.id }, include: { profile: true } })
    : null;
}
export async function requireUser() {
  const user = await getUser();
  if (!user) throw new AppError(401, "Please sign in to continue.");
  return user;
}
export async function pageUser() {
  const user = await getUser();
  if (!user) redirect("/sign-in");
  return user;
}
export async function requireAdmin() {
  const user = await requireUser();
  if (!canManage(user.role)) throw new AppError(403, "Administrator access is required.");
  return user;
}
export async function adminPageUser() {
  const user = await pageUser();
  if (!canManage(user.role)) redirect("/dashboard");
  return user;
}
