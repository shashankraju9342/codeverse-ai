import { SaveCourse, ReviewForm } from "@/features/learning/course-actions";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, BookOpen, Clock, GraduationCap, Play } from "lucide-react";
import { db } from "@/server/db";
import { getUser } from "@/server/session";
import { ActionButton } from "@/components/action-button";
import { courseRequirements, learningRecommendations } from "@/server/course-progress";
import type { RoadmapStage } from "@/prisma/curriculum/roadmaps";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await db.course.findFirst({ where: { slug, published: true } });
  return {
    title: c?.title ?? "Course",
    description: c?.subtitle,
    alternates: { canonical: `/courses/${slug}` },
  };
}

export default async function CourseDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [c, user] = await Promise.all([
    db.course.findFirst({
      where: { slug, published: true },
      include: {
        category: true,
        modules: {
          where: { status: "PUBLISHED" },
          orderBy: { position: "asc" },
          include: {
            projects: true,
            lessons: {
              where: { status: "PUBLISHED" },
              orderBy: { position: "asc" },
              include: { _count: { select: { exercises: true } } },
            },
          },
        },
        reviews: { where: { approved: true }, include: { user: { select: { name: true } } } },
        _count: { select: { enrollments: true } },
      },
    }),
    getUser(),
  ]);

  if (!c) notFound();

  const enrollment = user
    ? await db.enrollment.findUnique({
        where: { userId_courseId: { userId: user.id, courseId: c.id } },
      })
    : null;

  const first = c.modules.flatMap((m) => m.lessons)[0];
  const requirements = enrollment && user ? await courseRequirements(user.id, c.id) : null;
  const recommendations = enrollment && user ? await learningRecommendations(user.id, c.id) : [];
  const roadmap = Array.isArray(c.roadmap) ? (c.roadmap as unknown as RoadmapStage[]) : [];

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb Bar */}
      <div className="flex items-center justify-between text-xs text-[var(--muted)]">
        <div className="flex items-center gap-2">
          <Link href="/courses" className="hover:text-[var(--text)] transition-colors">
            Courses
          </Link>
          <span>/</span>
          <span className="text-[var(--accent)] font-medium">{c.category.name}</span>
          <span>/</span>
          <span className="text-[var(--text)] font-semibold truncate max-w-xs">{c.title}</span>
        </div>
        {enrollment && (
          <Link
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 hover:bg-indigo-500/20 text-xs font-semibold transition-all"
            href={`/notebooks?course=${encodeURIComponent(c.id)}`}
          >
            <BookOpen className="w-3.5 h-3.5" /> AI Study Notebook
          </Link>
        )}
      </div>

      {/* Main Course Layout: 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Course Details & Curriculum (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Header Banner */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950/40 via-slate-900/60 to-slate-950/80 p-6 md:p-8 border border-slate-800/80 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 text-xs font-bold">
                {c.category.name}
              </span>
              <span className="px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold">
                {c.level}
              </span>
              <span className="px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold">
                {c.language}
              </span>
              <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
                {c.premium ? "Premium" : "Free Access"}
              </span>
              {c.curriculumState === "PARTIAL" && (
                <span className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold">
                  Expanding Curriculum
                </span>
              )}
            </div>

            <h1 className="text-2xl md:text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
              {c.title}
            </h1>
            <p className="text-sm md:text-base text-slate-300 leading-relaxed">
              {c.subtitle}
            </p>
            <p className="text-xs md:text-sm text-slate-400 leading-relaxed pt-1">
              {c.description}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-slate-800/80 text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-medium text-slate-200">
                <Clock className="w-4 h-4 text-indigo-400" /> {c.durationMinutes} mins
              </span>
              <span>·</span>
              <span className="flex items-center gap-1.5 font-medium text-slate-200">
                <BookOpen className="w-4 h-4 text-indigo-400" />{" "}
                {c.modules.reduce((s, m) => s + m.lessons.length, 0)} interactive lessons
              </span>
              <span>·</span>
              <span>{c._count.enrollments} learners enrolled</span>
              <span>·</span>
              <span>By {c.instructor}</span>
            </div>
          </div>

          {/* Your Learning Progress Card (if enrolled) */}
          {requirements && (
            <div className="card space-y-4 p-6 rounded-2xl border border-[var(--line)] bg-[var(--panel)]">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-[var(--text)]">Your Learning Progress</h2>
                  <p className="text-xs text-[var(--muted)]">
                    {requirements.completedModules} of {requirements.modules.length} modules completed
                  </p>
                </div>
                <span className="text-xl font-extrabold text-indigo-400">
                  {requirements.percent}%
                </span>
              </div>
              <div className="w-full bg-[var(--panel2)] h-2 rounded-full overflow-hidden border border-[var(--line)]">
                <div
                  className="bg-indigo-500 h-full transition-all"
                  style={{ width: `${requirements.percent}%` }}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                {requirements.modules.map((m) => (
                  <div key={m.id} className="p-3 rounded-xl bg-[var(--panel2)] text-xs space-y-1 border border-[var(--line)]/50">
                    <span className="font-semibold block text-[var(--text)] truncate">{m.title}</span>
                    <span className="text-[var(--muted)] block">
                      {m.lessonsDone}/{m.lessons} lessons · {m.exercisesDone}/{m.exercises} exercises
                    </span>
                  </div>
                ))}
              </div>

              {recommendations.length > 0 && (
                <div className="pt-3 border-t border-[var(--line)] space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">Suggested Practice</h3>
                  <div className="space-y-1.5">
                    {recommendations.map((r) => (
                      <Link
                        key={r.exerciseId}
                        href={`/learn/${slug}/${r.lessonId}`}
                        className="p-2.5 rounded-lg bg-[var(--panel2)] hover:bg-[var(--line)]/50 text-xs flex items-center justify-between transition-colors block border border-[var(--line)]/40"
                      >
                        <span className="font-medium text-indigo-400">{r.topic}: {r.title}</span>
                        <span className="text-[var(--muted)] text-[11px]">{r.reason}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* What You'll Learn */}
          <div className="card space-y-4 p-6 rounded-2xl border border-[var(--line)] bg-[var(--panel)]">
            <h2 className="text-lg font-bold text-[var(--text)] flex items-center gap-2">
              <Check className="w-5 h-5 text-indigo-400" /> What You’ll Learn
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {c.outcomes.map((o) => (
                <div key={o} className="flex items-start gap-2.5 text-xs md:text-sm text-slate-300 leading-relaxed">
                  <div className="w-5 h-5 rounded-full bg-indigo-500/10 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5 border border-indigo-500/20">
                    <Check className="w-3 h-3" />
                  </div>
                  <span>{o}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Course Curriculum Modules & Lessons */}
          <div className="card space-y-4 p-6 rounded-2xl border border-[var(--line)] bg-[var(--panel)]">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[var(--text)] flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-indigo-400" /> Course Curriculum
                </h2>
                <p className="text-xs text-[var(--muted)] mt-0.5">
                  {c.modules.length} structured modules · {c.modules.reduce((s, m) => s + m.lessons.length, 0)} hands-on lessons
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              {c.modules.map((m, mIdx) => (
                <div key={m.id} className="rounded-xl border border-[var(--line)] bg-[var(--panel2)] overflow-hidden">
                  <div className="p-4 flex items-center justify-between border-b border-[var(--line)]/60">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-400 block">
                        Module {mIdx + 1}
                      </span>
                      <h3 className="text-sm font-bold text-[var(--text)] mt-0.5">{m.title}</h3>
                      {m.completionCriteria && (
                        <p className="text-[11px] text-[var(--muted)] mt-0.5">{m.completionCriteria}</p>
                      )}
                    </div>
                    <span className="text-xs text-[var(--muted)] font-medium shrink-0">
                      {m.lessons.length} lessons
                    </span>
                  </div>

                  <div className="p-2 space-y-1">
                    {m.lessons.map((l) => (
                      <div
                        key={l.id}
                        className="px-3 py-2 rounded-lg hover:bg-[var(--panel)] transition-colors flex items-center justify-between text-xs group"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-5 h-5 rounded-full bg-[var(--line)] group-hover:bg-indigo-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors text-[10px] text-[var(--muted)]">
                            <Play className="w-2.5 h-2.5" />
                          </div>
                          <span className="font-medium text-[var(--text)]">{l.title}</span>
                        </div>
                        <span className="text-[var(--muted)] text-[11px] font-mono">{l.durationMinutes}m</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Full Course Roadmap (if present) */}
          {roadmap.length > 0 && (
            <div className="card space-y-4 p-6 rounded-2xl border border-[var(--line)] bg-[var(--panel)]">
              <h2 className="text-lg font-bold text-[var(--text)]">Curriculum Progression Roadmap</h2>
              <p className="text-xs text-[var(--muted)]">
                The comprehensive learning path from fundamentals to production-ready mastery.
              </p>
              <div className="space-y-4 pt-2">
                {roadmap.map((stage, idx) => (
                  <div key={stage.stage} className="p-4 rounded-xl border border-[var(--line)] bg-[var(--panel2)] space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-indigo-500/10 text-indigo-400 font-bold text-xs flex items-center justify-center border border-indigo-500/20">
                        {idx + 1}
                      </span>
                      <h3 className="text-sm font-bold text-[var(--text)]">{stage.stage}</h3>
                    </div>
                    <p className="text-xs text-[var(--muted)] pl-8">{stage.outcome}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Requirements & Reviews */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="card space-y-3 p-5 rounded-2xl border border-[var(--line)] bg-[var(--panel)]">
              <h3 className="text-sm font-bold text-[var(--text)]">Prerequisites & Requirements</h3>
              <div className="space-y-2 text-xs text-slate-300">
                {c.requirements.map((r, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="text-indigo-400 font-bold">•</span>
                    <span>{r}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card space-y-3 p-5 rounded-2xl border border-[var(--line)] bg-[var(--panel)]">
              <h3 className="text-sm font-bold text-[var(--text)]">Learner Reviews</h3>
              {c.reviews.length ? (
                c.reviews.map((r) => (
                  <div key={r.id} className="p-2.5 rounded-lg bg-[var(--panel2)] text-xs space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>{r.user.name}</span>
                      <span className="text-amber-400">★ {r.rating}/5</span>
                    </div>
                    <p className="text-[var(--muted)]">{r.text}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-[var(--muted)]">
                  No published reviews yet. Completed modules allow authenticated reviews.
                </p>
              )}
              {enrollment && <ReviewForm courseId={c.id} />}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Sticky CodeBox Enrollment Card (4 cols) */}
        <div className="lg:col-span-4 sticky top-24 space-y-4">
          <div className="rounded-3xl border border-indigo-500/20 bg-[var(--panel)] shadow-xl shadow-indigo-950/20 p-6 space-y-5">
            {/* Thumbnail Mockup */}
            <div className="aspect-video w-full rounded-2xl bg-gradient-to-tr from-indigo-900/60 via-slate-900 to-slate-950 flex flex-col items-center justify-center p-4 text-center border border-slate-800">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-2">
                <GraduationCap className="w-7 h-7" />
              </div>
              <span className="text-xs font-bold text-white tracking-wide">{c.title}</span>
              <span className="text-[11px] text-slate-400">{c.modules.reduce((s, m) => s + m.lessons.length, 0)} Interactive Lessons</span>
            </div>

            {/* Price / Access Header */}
            <div className="flex items-baseline justify-between pt-1">
              <div>
                <span className="text-2xl font-black text-white">{c.premium ? "Premium" : "Free"}</span>
                <span className="text-xs text-slate-400 ml-1.5 font-normal">Full Lifetime Access</span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold">
                100% Free Access
              </span>
            </div>

            {/* Primary Action Button */}
            {first &&
              (enrollment ? (
                <Link
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-sm shadow-md shadow-indigo-600/30 flex items-center justify-center gap-2 transition-all"
                  href={`/learn/${slug}/${requirements?.resumeLessonId ?? first.id}`}
                >
                  <Play className="w-4 h-4 fill-white" /> Continue Learning
                </Link>
              ) : user ? (
                <ActionButton
                  action="enroll"
                  body={{ courseId: c.id }}
                  href={`/learn/${slug}/${first.id}`}
                >
                  Enroll Now — Free
                </ActionButton>
              ) : (
                <Link
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-sm shadow-md shadow-indigo-600/30 flex items-center justify-center gap-2 transition-all"
                  href="/sign-up"
                >
                  Sign Up & Enroll Free
                </Link>
              ))}

            {enrollment && <SaveCourse courseId={c.id} saved={enrollment.saved} />}

            {/* Feature Checklist */}
            <div className="space-y-2.5 pt-3 border-t border-[var(--line)] text-xs text-slate-300">
              <span className="font-bold text-[var(--muted)] uppercase tracking-wider block text-[11px]">
                This course includes:
              </span>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>{c.durationMinutes} minutes on-demand learning</span>
              </div>
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>{c.modules.reduce((s, m) => s + m.lessons.length, 0)} interactive coding lessons</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>
                  {c.modules.reduce((s, m) => s + m.lessons.reduce((n, l) => n + l._count.exercises, 0), 0)} verified coding exercises
                </span>
              </div>
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>Verified Certificate of Completion</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
