import "dotenv/config";
import { db } from "../server/db";
const email = process.argv[2]?.trim().toLowerCase();
if (!email || !email.includes("@"))
  throw new Error("Usage: npm run admin:bootstrap -- existing-verified-account@example.com");
const user = await db.user.findUnique({ where: { email } });
if (!user?.emailVerified) throw new Error("Create and verify the account before granting access.");
if (await db.user.count({ where: { role: "SUPER_ADMIN" } }))
  throw new Error("A super administrator already exists. Manage roles through the admin console.");
await db.$transaction(async (tx) => {
  await tx.user.update({ where: { id: user.id }, data: { role: "SUPER_ADMIN" } });
  await tx.session.deleteMany({ where: { userId: user.id } });
  await tx.auditLog.create({
    data: { userId: user.id, action: "BOOTSTRAP_SUPER_ADMIN", entity: "User", entityId: user.id },
  });
});
console.log("The verified account is now the first super administrator. Sign in again.");
await db.$disconnect();
