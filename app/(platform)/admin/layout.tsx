import { redirect } from "next/navigation";
import Link from "next/link";
import { pageUser } from "@/server/session";
import { canManage } from "@/lib/learning";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await pageUser();
  if (!canManage(user.role)) redirect("/dashboard");
  return (
    <>
      <nav className="tabs" aria-label="Administration">
        <Link href="/admin">Overview & reviews</Link>
        <Link href="/admin/courses">Course CMS</Link>
        <Link href="/admin/gate">GATE question bank</Link>
        <Link href="/admin/users">Users & roles</Link>
      </nav>
      {children}
    </>
  );
}
