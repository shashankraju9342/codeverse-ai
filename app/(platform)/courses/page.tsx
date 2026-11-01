import Link from "next/link";
import { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { CourseCard, Empty } from "@/components/ui";
import { Search, Sparkles, BookOpen } from "lucide-react";

export const metadata = { title: "Explore Courses — CodeVerse AI" };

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

  const categoryQueryLink = (catName?: string) => {
    const params = new URLSearchParams(
      Object.fromEntries(Object.entries(p).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")),
    );
    if (catName) params.set("category", catName);
    else params.delete("category");
    const qs = params.toString();
    return `/courses${qs ? `?${qs}` : ""}`;
  };

  return (
    <div className="space-y-8">
      {/* CodeBox Header Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950/40 via-slate-900/60 to-slate-950/80 p-8 md:p-10 border border-slate-800/80 shadow-sm">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-xs font-semibold text-indigo-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Interactive Learning Curriculum</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white">
            Explore Courses to Master
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            Build strong computer science fundamentals, master full-stack software development, and conquer GATE CSE with hands-on interactive lessons, verified code execution, and AI study notebooks.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-400">
            <span className="flex items-center gap-1.5 font-medium text-slate-200">
              <BookOpen className="w-4 h-4 text-indigo-400" /> {count} Foundation Courses
            </span>
            <span>·</span>
            <Link className="text-indigo-400 hover:text-indigo-300 underline underline-offset-4" href="/courses/roadmap">
              View Curriculum Roadmap
            </Link>
            <span>·</span>
            <Link className="text-indigo-400 hover:text-indigo-300 underline underline-offset-4" href="/learning-paths">
              Explore Learning Paths
            </Link>
          </div>
        </div>
      </div>

      {/* CodeBox Category Pill Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 notebook-scroll">
        <Link
          href={categoryQueryLink(undefined)}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
            !p.category
              ? "bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-600/30"
              : "bg-[var(--panel)] border-[var(--line)] text-slate-400 hover:text-[var(--text)] hover:border-[var(--accent)]"
          }`}
        >
          All Categories
        </Link>
        {categories.map((c) => (
          <Link
            key={c.id}
            href={categoryQueryLink(c.name)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
              p.category === c.name
                ? "bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-600/30"
                : "bg-[var(--panel)] border-[var(--line)] text-slate-400 hover:text-[var(--text)] hover:border-[var(--accent)]"
            }`}
          >
            {c.name}
          </Link>
        ))}
      </div>

      {/* Search & Filter Controls Bar */}
      <form className="p-4 md:p-5 rounded-2xl bg-[var(--panel)] border border-[var(--line)] shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div className="space-y-1.5 lg:col-span-2">
          <label className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider block">
            Search Courses & Skills
          </label>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              name="q"
              defaultValue={p.q}
              placeholder="Python, algorithms, SQL, React…"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[var(--line)] bg-[var(--panel2)] focus:border-indigo-500 focus:outline-none transition-all text-[var(--text)] placeholder:text-slate-500"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider block">
            Difficulty Level
          </label>
          <select
            name="level"
            defaultValue={p.level ?? ""}
            className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--line)] bg-[var(--panel2)] focus:border-indigo-500 focus:outline-none transition-all text-[var(--text)]"
          >
            <option value="">All Levels</option>
            {["Beginner", "Intermediate", "Advanced"].map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider block">
            Sort Order
          </label>
          <select
            name="sort"
            defaultValue={p.sort ?? "newest"}
            className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--line)] bg-[var(--panel2)] focus:border-indigo-500 focus:outline-none transition-all text-[var(--text)]"
          >
            <option value="newest">Newest First</option>
            <option value="popular">Most Enrolled</option>
            <option value="beginner">Beginner Friendly</option>
          </select>
        </div>

        <div>
          <button
            type="submit"
            className="w-full py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-all shadow-sm shadow-indigo-600/30 h-[38px] flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" /> Apply Filters
          </button>
        </div>
      </form>

      {/* Courses Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-[var(--muted)]">
          <span>
            Showing <strong>{courses.length}</strong> of <strong>{count}</strong> published courses
          </span>
          {(p.q || p.category || p.level || p.price) && (
            <Link href="/courses" className="text-indigo-400 hover:underline">
              Clear all filters
            </Link>
          )}
        </div>

        {courses.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((c) => (
              <CourseCard key={c.id} course={c} />
            ))}
          </div>
        ) : (
          <Empty
            title="No courses match your criteria."
            description="Try searching with different keywords or clearing your active filters."
            href="/courses"
            label="Clear filters"
          />
        )}
      </div>

      {/* Pagination */}
      {count > 6 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          {page > 1 && (
            <Link className="button secondary small" href={pageLink(page - 1)}>
              ← Previous
            </Link>
          )}
          <span className="text-xs text-[var(--muted)] font-medium">
            Page {page} of {Math.ceil(count / 6)}
          </span>
          {page * 6 < count && (
            <Link className="button secondary small" href={pageLink(page + 1)}>
              Next →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
