import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Sparkles,
  Terminal,
  CheckCircle2,
  FolderKanban,
  Award,
  Zap,
  Orbit,
  Cpu,
  ChevronRight,
} from "lucide-react";
import { db } from "@/server/db";
import { PublicHeader, Footer, GateDisclaimer } from "@/components/public-shell";
import { CourseCard } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [courses, lessons, questions, projects, categories] = await Promise.all([
    db.course.findMany({
      where: { published: true },
      include: {
        modules: {
          where: { status: "PUBLISHED" },
          include: { lessons: { where: { status: "PUBLISHED" }, select: { id: true } } },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.lesson.count({ where: { module: { course: { published: true } } } }),
    db.gateQuestion.count({ where: { status: "VERIFIED" } }),
    db.project.count(),
    db.category.findMany({ include: { _count: { select: { courses: true } } } }),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Sticky Header */}
      <PublicHeader />

      <main id="main" className="flex-1">
        {/* ========================================================= */}
        {/* HERO SECTION — CODEBOX STYLE                              */}
        {/* ========================================================= */}
        <section className="relative overflow-hidden pt-12 pb-20 md:pt-20 md:pb-32">
          {/* Subtle background glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-transparent blur-3xl pointer-events-none -z-10" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
              {/* Left Column: Heading, Subtitle & Actions */}
              <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-semibold uppercase tracking-wider shadow-sm">
                  <Sparkles size={14} className="animate-pulse" />
                  Next-Gen AI Learning Platform
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
                  Start Your{" "}
                  <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 dark:from-indigo-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">
                    Coding Adventure
                  </span>
                </h1>

                <p className="text-base sm:text-lg lg:text-xl text-slate-600 dark:text-slate-300 max-w-2xl mx-auto lg:mx-0 leading-relaxed font-normal">
                  Master modern programming, algorithms, and artificial intelligence with interactive
                  courses, an in-browser multi-language playground, deliberate GATE CS preparation,
                  and intelligent source-grounded AI guidance.
                </p>

                {/* CTA Row */}
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
                  <Link
                    href="/sign-up"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl font-bold text-white bg-gradient-to-r from-indigo-600 via-indigo-500 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-lg shadow-indigo-500/25 transition-all hover:shadow-indigo-500/35 hover:-translate-y-0.5 text-base"
                  >
                    <span>Get Started Free</span>
                    <ArrowRight size={17} />
                  </Link>

                  <Link
                    href="/courses"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all text-base hover:-translate-y-0.5"
                  >
                    <BookOpen size={17} />
                    <span>Explore Courses</span>
                  </Link>
                </div>

                {/* Highlights pill tags */}
                <div className="pt-4 flex flex-wrap items-center justify-center lg:justify-start gap-6 text-xs text-slate-500 dark:text-slate-400 font-medium">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-emerald-500" />
                    Interactive Coding Exercises
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-emerald-500" />
                    Python, Java, C++, TypeScript
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-emerald-500" />
                    Free Access
                  </span>
                </div>
              </div>

              {/* Right Column: CodeBox Live Editor Preview */}
              <div className="lg:col-span-5 relative">
                {/* Glow behind the editor */}
                <div className="absolute -inset-1.5 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-3xl blur-xl opacity-20 dark:opacity-30 -z-10" />

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] shadow-2xl overflow-hidden text-xs font-mono">
                  {/* Window Bar */}
                  <div className="px-4 py-3 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-rose-500 inline-block" />
                      <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
                      <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" />
                    </div>
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <span className="px-2.5 py-0.5 rounded-md bg-white dark:bg-slate-800 font-medium text-[11px] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                        main.py
                      </span>
                      <span className="text-[11px] opacity-60">App.tsx</span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-indigo-500 font-semibold">
                      <Zap size={13} /> Run
                    </div>
                  </div>

                  {/* Code Snippet Area */}
                  <div className="p-5 text-slate-800 dark:text-slate-200 leading-relaxed overflow-x-auto select-none">
                    <div className="text-slate-400 dark:text-slate-500 italic">
                      # Welcome to CodeVerse AI Coding Playground
                    </div>
                    <div className="mt-1">
                      <span className="text-purple-600 dark:text-purple-400 font-semibold">from</span>{" "}
                      codeverse <span className="text-purple-600 dark:text-purple-400 font-semibold">import</span>{" "}
                      InteractiveCourse, AIAssistant
                    </div>
                    <div className="mt-3">
                      <span className="text-blue-600 dark:text-blue-400 font-semibold">class</span>{" "}
                      <span className="text-amber-600 dark:text-amber-400 font-bold">StudentEngineer</span>:
                    </div>
                    <div className="pl-4">
                      <span className="text-blue-600 dark:text-blue-400 font-semibold">def</span>{" "}
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">__init__</span>(self, name):
                    </div>
                    <div className="pl-8 text-slate-600 dark:text-slate-300">
                      self.name = name
                    </div>
                    <div className="pl-8 text-slate-600 dark:text-slate-300">
                      self.skills = [<span className="text-emerald-600 dark:text-emerald-400">&quot;Python&quot;</span>, <span className="text-emerald-600 dark:text-emerald-400">&quot;AI/ML&quot;</span>, <span className="text-emerald-600 dark:text-emerald-400">&quot;GATE CS&quot;</span>]
                    </div>
                    <div className="mt-2 pl-4">
                      <span className="text-blue-600 dark:text-blue-400 font-semibold">def</span>{" "}
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">solve_problem</span>(self, problem):
                    </div>
                    <div className="pl-8">
                      <span className="text-purple-600 dark:text-purple-400 font-semibold">return</span>{" "}
                      AIAssistant.explain_and_run(problem)
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800/80 text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center justify-between">
                      <span>✓ Output: Execution succeeded (0ms)</span>
                      <span className="font-bold">100% Passed</span>
                    </div>
                  </div>
                </div>

                {/* Floating Badges */}
                <div className="absolute -bottom-4 -left-4 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Terminal size={15} className="text-indigo-500" />
                  <span>Python 3.14 & Java 21 Child Runtime</span>
                </div>

                <div className="absolute -top-4 -right-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl flex items-center gap-1.5 text-xs font-semibold text-purple-600 dark:text-purple-400">
                  <Sparkles size={14} />
                  <span>Grounded RAG AI</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================= */}
        {/* METRICS COUNTER STRIP                                     */}
        {/* ========================================================= */}
        <section className="border-y border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 backdrop-blur-sm py-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
              <div>
                <strong className="block text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                  {courses.length}+
                </strong>
                <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                  Foundation Courses
                </span>
              </div>
              <div>
                <strong className="block text-2xl sm:text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
                  {lessons}+
                </strong>
                <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                  Authored Lessons
                </span>
              </div>
              <div>
                <strong className="block text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                  {questions}+
                </strong>
                <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                  GATE CS Questions
                </span>
              </div>
              <div>
                <strong className="block text-2xl sm:text-3xl font-extrabold text-purple-600 dark:text-purple-400">
                  {projects}+
                </strong>
                <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                  Hands-On Projects
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================= */}
        {/* POPULAR COURSES TO EXPLORE — CODEBOX STYLE                */}
        {/* ========================================================= */}
        <section className="py-20 md:py-28">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            {/* Section Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  <BookOpen size={14} /> Curated Curriculum
                </div>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Popular Courses to Explore
                </h2>
                <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base max-w-xl">
                  Structured learning paths designed for beginners and advanced engineers to build
                  practical, job-ready programming skills.
                </p>
              </div>

              <Link
                href="/courses"
                className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors shrink-0"
              >
                <span>View all courses</span>
                <ArrowRight size={16} />
              </Link>
            </div>

            {/* Category / Topic Badges */}
            <div className="flex flex-wrap gap-2 pt-1 select-none">
              <Link
                href="/courses"
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-indigo-600 text-white shadow-sm"
              >
                All Courses ({courses.length})
              </Link>
              {categories.map((c) => (
                <Link
                  key={c.id}
                  href={`/courses?category=${encodeURIComponent(c.name)}`}
                  className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                >
                  {c.name} · {c._count.courses}
                </Link>
              ))}
            </div>

            {/* Course Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {courses.slice(0, 6).map((c) => (
                <CourseCard key={c.id} course={c} />
              ))}
            </div>

            {/* Bottom Explore More CTA */}
            <div className="text-center pt-6">
              <Link
                href="/courses"
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl font-bold text-sm text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 shadow-sm transition-all hover:-translate-y-0.5"
              >
                <span>Explore Full Course Catalog ({courses.length} Courses)</span>
                <ChevronRight size={16} />
              </Link>
            </div>
          </div>
        </section>

        {/* ========================================================= */}
        {/* ADDITIONAL CODEVERSE AI CAPABILITIES                      */}
        {/* ========================================================= */}
        <section className="py-20 bg-slate-100/70 dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                <Cpu size={14} /> Full Developer Toolkit
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Everything You Need to Excel in Software & CS
              </h2>
              <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base">
                CodeVerse AI combines interactive learning with real developer tools, playground
                execution engines, and verified GATE computer science practice.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Feature 1 */}
              <div className="p-7 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-3">
                <div className="w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Terminal size={24} />
                </div>
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                  Multi-Language Playground
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Run Python 3.14, Java 21, C++, TypeScript, Rust, and SQL directly inside your
                  browser with real-time standard input/output and diagnostic logs.
                </p>
                <Link
                  href="/practice"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 pt-2 hover:underline"
                >
                  Open Playground →
                </Link>
              </div>

              {/* Feature 2 */}
              <div className="p-7 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-3">
                <div className="w-12 h-12 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                  <Sparkles size={24} />
                </div>
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                  AI Code Generation & Analysis
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Generate code proposals, explain complex logic, detect bugs, refactor code, and
                  generate unit tests with intelligent pair programming.
                </p>
                <Link
                  href="/practice"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-purple-600 dark:text-purple-400 pt-2 hover:underline"
                >
                  Try AI Assistant →
                </Link>
              </div>

              {/* Feature 3 */}
              <div className="p-7 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-3">
                <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <Orbit size={24} />
                </div>
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                  GATE CS Command Center
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Prepare for GATE Computer Science with topic mastery tracking, timed practice
                  quizzes, previous year questions, and a personal mistake book.
                </p>
                <Link
                  href="/gate"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 pt-2 hover:underline"
                >
                  Enter GATE Center →
                </Link>
              </div>

              {/* Feature 4 */}
              <div className="p-7 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-3">
                <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <BookOpen size={24} />
                </div>
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                  AI Study Notebook
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Grounded document learning inspired by NotebookLM. Attach your PDFs or DOCX lecture
                  notes and get verifiable citation-backed study guides and Q&A.
                </p>
                <Link
                  href="/notebooks"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 pt-2 hover:underline"
                >
                  Open Study Notebook →
                </Link>
              </div>

              {/* Feature 5 */}
              <div className="p-7 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-3">
                <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <FolderKanban size={24} />
                </div>
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                  Hands-On Projects
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Build full-stack real-world applications with downloadable source code, milestone
                  checkpoints, and practical implementation guides.
                </p>
                <Link
                  href="/projects"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 pt-2 hover:underline"
                >
                  Explore Projects →
                </Link>
              </div>

              {/* Feature 6 */}
              <div className="p-7 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Award size={24} />
                </div>
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                  Verifiable Certificates
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Complete course curriculums and knowledge checkpoints to earn unique, verifiable
                  CodeVerse certificates to showcase your engineering milestones.
                </p>
                <Link
                  href="/certificates"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 pt-2 hover:underline"
                >
                  View Certificates →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================= */}
        {/* GATE PREP BANNER                                          */}
        {/* ========================================================= */}
        <section className="py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl p-8 sm:p-12 bg-gradient-to-br from-indigo-900/40 via-purple-900/30 to-slate-900 border border-indigo-500/30 shadow-xl relative overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold uppercase tracking-wider">
                    <Orbit size={13} /> GATE CS · Targeted Mastery
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    Know your weak spots. Build your next advantage.
                  </h2>
                  <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                    Go beyond a question bank. Track where you lose negative marks, revisit difficult
                    topics, and practice with smart adaptive question priorities.
                  </p>
                  <div className="pt-2">
                    <Link
                      href="/gate"
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-500 transition shadow-lg shadow-indigo-600/30 text-sm"
                    >
                      Enter GATE Command Center
                      <ArrowRight size={16} />
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-200">
                  {[
                    "MCQ, MSQ & NAT numericals",
                    "Timed mock practice tests",
                    "Topic mastery tracking",
                    "Personal mistake notebook",
                    "Adaptive practice priorities",
                    "Manageable revision plan",
                  ].map((s) => (
                    <div
                      key={s}
                      className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2 backdrop-blur-sm"
                    >
                      <CheckCircle2 size={16} className="text-indigo-400 shrink-0" />
                      <span>{s}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================= */}
        {/* 4-STEP LEARNING PATHWAY                                   */}
        {/* ========================================================= */}
        <section className="py-20 border-t border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Structured Pathway
              </div>
              <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">
                From “I wonder” to “I built it.”
              </h2>
              <p className="text-slate-600 dark:text-slate-400 text-sm">
                A deliberate step-by-step methodology to turn technical curiosity into mastery.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  step: "01",
                  title: "Learn",
                  desc: "Build understanding through structured lessons, visual diagrams, and code walkthroughs.",
                },
                {
                  step: "02",
                  title: "Practice",
                  desc: "Test your skills in the multi-language coding playground and knowledge checkpoints.",
                },
                {
                  step: "03",
                  title: "Build",
                  desc: "Turn your skills into production-ready full-stack projects you can showcase.",
                },
                {
                  step: "04",
                  title: "Master",
                  desc: "Track real progress, earn verifiable certificates, and choose your next challenge.",
                },
              ].map(({ step, title, desc }) => (
                <div
                  key={step}
                  className="p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
                >
                  <span className="text-3xl font-black text-indigo-600/40 dark:text-indigo-400/30">
                    {step}
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">{title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ========================================================= */}
        {/* FAQ SECTION                                               */}
        {/* ========================================================= */}
        <section className="py-20 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#070a12]/50">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="text-center space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Frequently Asked Questions
              </div>
              <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">
                Your questions, answered.
              </h2>
            </div>

            <div className="space-y-4">
              {[
                [
                  "Can I start as a complete beginner?",
                  "Yes. The foundation courses introduce concepts step-by-step through short readings, interactive code examples, and knowledge checks. You can choose Beginner in your learning preferences.",
                ],
                [
                  "Are the GATE questions official previous-year questions?",
                  "The initial questions are original CodeVerse practice material labeled PRACTICE. Official PYQs can be imported through the authorized-source import workflow with verification.",
                ],
                [
                  "What does a CodeVerse certificate represent?",
                  "A CodeVerse completion certificate records that you completed the course curriculum lessons and passed its knowledge checkpoint. It is verifiable via its unique certificate ID.",
                ],
                [
                  "Does the platform predict my official GATE score?",
                  "No. After at least three completed practice tests, an estimate summarizes your recent normalized practice performance. It is an internal benchmark, not an official score prediction.",
                ],
              ].map(([q, a]) => (
                <details
                  key={q}
                  className="group p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm transition-all"
                >
                  <summary className="cursor-pointer font-bold text-base text-slate-900 dark:text-white flex items-center justify-between list-none">
                    <span>{q}</span>
                    <span className="text-indigo-500 group-open:rotate-180 transition-transform text-lg">
                      ↓
                    </span>
                  </summary>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-slate-800/80 pt-3">
                    {a}
                  </p>
                </details>
              ))}
            </div>

            <div className="pt-4 text-center">
              <GateDisclaimer />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
