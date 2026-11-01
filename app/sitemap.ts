import type { MetadataRoute } from "next";
import { db } from "@/server/db";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const courses = await db.course.findMany({
    where: { published: true },
    select: { slug: true, updatedAt: true },
  });
  return [
    ...[
      "",
      "/courses",
      "/learning-paths",
      "/projects",
      "/about",
      "/pricing",
      "/privacy",
      "/terms",
    ].map((path) => ({ url: base + path })),
    ...courses.map((c) => ({ url: `${base}/courses/${c.slug}`, lastModified: c.updatedAt })),
  ];
}
