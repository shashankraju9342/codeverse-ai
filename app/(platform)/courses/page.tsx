import Link from "next/link";
import { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { Heading, CourseCard, Empty } from "@/components/ui";
export const metadata = { title: "Explore courses" };
export default async function Courses({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const p = await searchParams;
  const categories = await db.category.findMany({ orderBy: { name: "asc" } });
  const where: Prisma.CourseWhereInput = {
    published: true,
    ...(p.q
      ? { OR: [{ title: { contains: p.q, mode: "insensitive" } }, { skills: { has: p.q } }] }
      : {}),
    ...(p.category ? { category: { name: p.category } } : {}),
    ...(p.level ? { level: p.level } : {}),
    ...(p.duration === "short" ? { durationMinutes: { lte: 60 } } : {}),
    ...(p.price ? { premium: p.price === "premium" } : {}),
  };
  const count = await db.course.count({ where });
  const requestedPage = Number(p.page);
  const page = Math.min(
    Math.max(1, Math.ceil(count / 6)),
    Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1,
  );
  const include = {
    modules: {
      where: { status: "PUBLISHED" },
      include: { lessons: { where: { status: "PUBLISHED" }, select: { id: true } } },
    },
  } as const;
  const orderBy: Prisma.CourseOrderByWithRelationInput[] =
    p.sort === "popular"
      ? [{ enrollments: { _count: "desc" } }, { id: "asc" }]
      : [{ createdAt: "desc" }, { id: "asc" }];
  // Page across level groups: alphabetical order would put Advanced first.
  const groups =
    p.sort === "beginner"
      ? await db.course.groupBy({ by: ["level"], where, _count: { _all: true } })
      : [];
  const levelOrder = ["Beginner", "Intermediate", "Advanced"];
  groups.sort((a, b) => {
    const rank = (level: string) => (levelOrder.includes(level) ? levelOrder.indexOf(level) : 3);
    return rank(a.level) - rank(b.level) || a.level.localeCompare(b.level);
  });
  let skip = (page - 1) * 6;
  let remaining = 6;
  const windows = groups.flatMap((group) => {
    if (skip >= group._count._all) {
      skip -= group._count._all;
      return [];
    }
    const take = Math.min(remaining, group._count._all - skip);
    const window = { level: group.level, skip, take };
    skip = 0;
    remaining -= take;
    return take ? [window] : [];
  });
  const courses =
    p.sort === "beginner"
      ? (
          await Promise.all(
            windows.map(({ level, skip, take }) =>
              db.course.findMany({ where: { ...where, level }, include, orderBy, skip, take }),
            ),
          )
        ).flat()
      : await db.course.findMany({ where, include, orderBy, skip: (page - 1) * 6, take: 6 });
  const pageLink = (n: number) =>
    "/courses?" +
    new URLSearchParams({
      ...Object.fromEntries(Object.entries(p).filter((e): e is [string, string] => !!e[1])),
      page: String(n),
    }).toString();
  return (
    <>
      <Heading
        eyebrow="Your next chapter"
        title="Explore your possibilities."
        description="Build a strong foundation. Then see how far it takes you."
      />
      <p>
        <Link className="text-link" href="/courses/roadmap">
          See published, partial and planned courses
        </Link>
      </p>
      <form className="filter-bar">
        <label>
          Search courses
          <input name="q" defaultValue={p.q} placeholder="Python, algorithms, SQL…" />
        </label>
        <label>
          Category
          <select name="category" defaultValue={p.category ?? ""}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label>
          Level
          <select name="level" defaultValue={p.level ?? ""}>
            <option value="">All levels</option>
            {["Beginner", "Intermediate", "Advanced"].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label>
          Access
          <select name="price" defaultValue={p.price ?? ""}>
            <option value="">All courses</option>
            <option value="free">Free</option>
            <option value="premium">Premium</option>
          </select>
        </label>
        <label>
          Sort by
          <select name="sort" defaultValue={p.sort ?? "newest"}>
            <option value="newest">Newest</option>
            <option value="popular">Most enrolled</option>
            <option value="beginner">Beginner friendly</option>
          </select>
        </label>
        <button className="button secondary">Apply</button>
      </form>
      <div className="row between" style={{ marginBottom: 20 }}>
        <span className="muted tiny">
          {count} courses · English · Representative foundation content
        </span>
        <Link className="text-link" href="/learning-paths">
          Not sure where to start?
        </Link>
      </div>
      {courses.length ? (
        <div className="grid grid-3">
          {courses.map((c) => (
            <CourseCard key={c.id} course={c} />
          ))}
        </div>
      ) : (
        <Empty
          title="No courses match yet."
          description="Try another search or clear your filters."
          href="/courses"
          label="Clear filters"
        />
      )}
      {count > 6 && (
        <div className="pagination">
          {page > 1 && (
            <Link className="button secondary small" href={pageLink(page - 1)}>
              Previous
            </Link>
          )}
          <span>
            Page {page} of {Math.ceil(count / 6)}
          </span>
          {page * 6 < count && (
            <Link className="button secondary small" href={pageLink(page + 1)}>
              Next
            </Link>
          )}
        </div>
      )}
    </>
  );
}
