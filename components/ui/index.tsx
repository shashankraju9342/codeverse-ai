import Link from "next/link";
import { cn } from "@/lib/utils";
import { ArrowUpRight, BookOpen, Orbit } from "lucide-react";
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
  return (
    <Link className="course-card card" href={`/courses/${course.slug}`}>
      <div className={`course-art ${course.color}`}>
        <div className="art-grid" />
        <span className="code-glyph">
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
        <span className="course-orbit" />
        <Badge>{course.curriculumState === "PARTIAL" ? "IN DEVELOPMENT" : "FOUNDATIONS"}</Badge>
      </div>
      <div className="course-body">
        <div className="row between">
          <Badge>{course.level}</Badge>
          <span className="muted tiny">{course.durationMinutes} min</span>
        </div>
        <h3>{course.title}</h3>
        <p>{course.subtitle}</p>
        <div className="tags">
          {course.skills.slice(0, 2).map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
        {progress !== undefined ? (
          <>
            <div className="row between tiny">
              <span>
                {course.curriculumState === "PARTIAL" ? "Published activities" : "Your progress"}
              </span>
              <b>{progress}%</b>
            </div>
            <Progress value={progress} />
          </>
        ) : (
          <div className="course-footer">
            <span>
              <BookOpen size={14} />{" "}
              {course.modules
                ? course.modules.reduce((sum, m) => sum + m.lessons.length, 0) + " lessons"
                : "View syllabus"}
            </span>
            <span>
              Free <ArrowUpRight size={15} />
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}
