import { AppShell } from "@/components/app-shell";
import { getUser } from "@/server/session";
import { db } from "@/server/db";
export const dynamic = "force-dynamic";
export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const [user, courses, topics, projects] = await Promise.all([
    getUser(),
    db.course.findMany({
      where: { published: true },
      select: {
        slug: true,
        title: true,
        modules: { select: { lessons: { select: { id: true, title: true } } } },
      },
    }),
    db.gateTopic.findMany({ include: { subject: true } }),
    db.project.findMany({ select: { slug: true, title: true } }),
  ]);
  const searchItems = [
    ...courses.map((c) => ({ label: c.title, type: "Course", href: `/courses/${c.slug}` })),
    ...courses.flatMap((c) =>
      c.modules.flatMap((m) =>
        m.lessons.map((l) => ({
          label: l.title,
          type: "Lesson",
          href: `/learn/${c.slug}/${l.id}`,
        })),
      ),
    ),
    ...topics.map((t) => ({
      label: t.name,
      type: t.subject.name,
      href: `/gate/pyq?topic=${t.id}`,
    })),
    ...projects.map((p) => ({ label: p.title, type: "Project", href: `/projects/${p.slug}` })),
  ];
  return (
    <AppShell
      user={
        user
          ? {
              name: user.name,
              role: user.role,
              streak: user.profile?.streak ?? 0,
              level: user.profile?.currentLevel ?? 1,
            }
          : null
      }
      searchItems={searchItems}
    >
      {children}
    </AppShell>
  );
}
