import Link from "next/link";
import { cn } from "@/lib/utils";
import { ArrowUpRight, BookOpen, Clock, Orbit } from "lucide-react";
export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <section className={cn("card", className)}>{children}</section>;
}
export function Badge({ children, tone = "" }: { children: React.ReactNode; tone?: string }) {
  return <span className={cn("badge", tone)}>{children}</span>;
}
export function Progress({ value, label }: { value: number; label?: string }) {
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label={label ?? "Progress"}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: `${value}%` }} />
    </div>
  );
}
export function Empty({
  title,
  description,
  href,
  label = "Explore courses",
}: {
  title: string;
  description: string;
  href?: string;
  label?: string;
}) {
  return (
    <div className="empty">
      <Orbit size={32} />
      <h3>{title}</h3>
      <p>{description}</p>
      {href && (
        <Link className="button secondary" href={href}>
          {label}
        </Link>
      )}
    </div>
  );
}
export function Heading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function Stat({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  detail?: string;
  icon?: React.ReactNode;
}) {
  return (
    <Card className="stat">
      <div className="stat-label">
        {label}
        {icon}
      </div>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </Card>
  );
}
export function CourseCard({
  course,
  progress,
}: {
  course: {
    slug: string;
    title: string;
    subtitle: string;
    color: string;
    level: string;
    skills: string[];
    durationMinutes: number;
    curriculumState?: string;
    modules?: { lessons: { id: string }[] }[];
  };
  progress?: number;
}) {
  const lessonCount = course.modules
    ? course.modules.reduce((sum, m) => sum + m.lessons.length, 0)
    : 0;

  return (
    <Link
      className="group course-card relative flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden hover:border-indigo-500/50 hover:shadow-xl hover:shadow-indigo-500/10 transition-all duration-300 hover:-translate-y-1.5"
      href={`/courses/${course.slug}`}
    >
      {/* Thumbnail Banner */}
      <div
        className={`course-art ${course.color} relative h-44 w-full flex items-center justify-center overflow-hidden`}
      >
        <div className="art-grid absolute inset-0 opacity-30" />
        <div className="w-20 h-20 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300">
          <span className="code-glyph text-3xl font-extrabold text-white">
            {course.skills[0] === "Python"
              ? "Py"
              : course.skills[0] === "SQL"
                ? "SQL"
                : course.skills[0] === "GATE CS"
                  ? "∑"
                  : course.skills[0] === "Machine learning"
                    ? "AI"
                    : "</>"}
          </span>
        </div>
        <span className="absolute top-3.5 left-3.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-black/40 text-white backdrop-blur-md border border-white/10">
          {course.curriculumState === "PARTIAL" ? "In Development" : "Foundation"}
        </span>
        <span className="absolute top-3.5 right-3.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/90 text-slate-900 dark:bg-slate-900/90 dark:text-white backdrop-blur-md shadow-sm">
          {course.level}
        </span>
      </div>

      {/* Body Content */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1 font-medium">
              <Clock size={13} className="text-indigo-500" />
              {course.durationMinutes} min
            </span>
            <span className="flex items-center gap-1 font-medium">
              <BookOpen size={13} className="text-indigo-500" />
              {lessonCount ? `${lessonCount} lessons` : "Structured"}
            </span>
          </div>

          <h3 className="font-bold text-base md:text-lg text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors line-clamp-1">
            {course.title}
          </h3>

          <p className="text-xs md:text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
            {course.subtitle}
          </p>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {course.skills.slice(0, 3).map((s) => (
              <span
                key={s}
                className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700/60"
              >
                {s}
              </span>
            ))}
          </div>
        </div>

        {/* Footer / Progress */}
        {progress !== undefined ? (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500 font-medium">Your progress</span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400">{progress}%</span>
            </div>
            <Progress value={progress} />
          </div>
        ) : (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
              Free Access
            </span>
            <span className="font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
              Start Learning <ArrowUpRight size={14} />
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}
