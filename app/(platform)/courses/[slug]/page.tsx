import { SaveCourse, ReviewForm } from "@/features/learning/course-actions";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, BookOpen, Clock, GraduationCap, Play } from "lucide-react";
import { db } from "@/server/db";
import { getUser } from "@/server/session";
import { Heading, Badge, Card } from "@/components/ui";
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
              include: { _count: { select: { exercises: { where: { evaluationMode: { not: "INTERACTIVE" } } } } } },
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
    <>
      {enrollment && (
        <Link className="button secondary" href={`/notebooks?course=${encodeURIComponent(c.id)}`}>
          AI Study Notebook for this course
        </Link>
      )}
      <Link className="text-link" href="/courses">
        All courses
      </Link>
      <div style={{ marginTop: 24 }}>
        <Heading eyebrow={c.category.name} title={c.title} description={c.subtitle} />
      </div>
      <div className="grid" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
        <div className="gate-banner">
          <div>
            <div className="row wrap" style={{ marginBottom: 18 }}>
              <Badge tone="violet">{c.level}</Badge>
              <Badge>{c.language}</Badge>
              <Badge>{c.premium ? "Premium" : "Free"}</Badge>
              <Badge>
                {c.curriculumState === "PARTIAL" ? "Course in development" : "Introductory course"}
              </Badge>
            </div>
            <p>{c.description}</p>
            <div className="row wrap tiny muted">
              <span className="row">
                <Clock size={15} />
                {c.durationMinutes} min
              </span>
              <span className="row">
                <BookOpen size={15} />
                {c.modules.reduce((s, m) => s + m.lessons.length, 0)} lessons
              </span>
              <span>{c._count.enrollments} enrolled</span>
              <span>
                {c.modules.length} published modules ·{" "}
                {c.modules.reduce(
                  (s, m) => s + m.lessons.reduce((n, l) => n + l._count.exercises, 0),
                  0,
                )}{" "}
                exercises · {c.modules.reduce((s, m) => s + m.projects.length, 0)} projects
              </span>
            </div>
            <p className="tiny" style={{ marginTop: 16 }}>
              By {c.instructor}
            </p>
          </div>
          <div className="stack" style={{ alignContent: "center" }}>
            <GraduationCap size={45} className="accent" />
            {first &&
              (enrollment ? (
                <Link
                  className="button primary"
                  href={`/learn/${slug}/${requirements?.resumeLessonId ?? first.id}`}
                >
                  Continue learning
                </Link>
              ) : user ? (
                <ActionButton
                  action="enroll"
                  body={{ courseId: c.id }}
                  href={`/learn/${slug}/${first.id}`}
                >
                  Enroll for free
                </ActionButton>
              ) : (
                <Link className="button primary" href="/sign-up">
                  Create an account to enroll
                </Link>
              ))}
            {enrollment && <SaveCourse courseId={c.id} saved={enrollment.saved} />}
            <span className="tiny muted">
              {c.curriculumState === "PARTIAL"
                ? "This course is being expanded. Complete the available modules now; a full-course certificate is unavailable until all planned stages are published and passed. Earlier certificates retain their original curriculum version."
                : "Complete every required lesson, exercise, assessment and reviewed project to earn a certificate for this introductory curriculum."}
            </span>
          </div>
        </div>
        {requirements && (
          <Card>
            <h2>Your learning progress</h2>
            <p className="tiny muted">
              Progress counts the currently published requirements. New modules can lower this
              percentage while your completed lessons, submissions and earlier certificates remain
              saved. Certificates retain the curriculum version for which they were issued.
            </p>
            <p>
              {requirements.percent}% of published requirements · {requirements.completedModules}/
              {requirements.modules.length} modules completed
            </p>
            {requirements.modules.map((m) => (
              <p key={m.id}>
                {m.title}: {m.lessonsDone}/{m.lessons} lessons, {m.exercisesDone}/{m.exercises}{" "}
                required exercises, {m.projectsDone}/{m.projects} approved projects.
              </p>
            ))}
            {recommendations.length > 0 && (
              <>
                <h3>Suggested practice</h3>
                <p>These suggestions use your latest checked exercise results.</p>
                {recommendations.map((r) => (
                  <p key={r.exerciseId}>
                    <Link href={"/learn/" + slug + "/" + r.lessonId}>
                      {r.topic}: {r.title}
                    </Link>{" "}
                    — {r.reason}
                  </p>
                ))}
              </>
            )}
          </Card>
        )}
        {roadmap.length > 0 && (
          <Card>
            <h2>Beginner → Intermediate → Advanced → Final project → Final assessment</h2>
            <p>
              This is the full course plan. The published curriculum below shows what you can study
              today. Estimates above cover published lessons; project hours are listed in their
              briefs.
            </p>
            {roadmap.map((stage) => (
              <section key={stage.stage}>
                <h3>{stage.stage}</h3>
                <p>{stage.outcome}</p>
                <ul>
                  {stage.modules.map((title) => (
                    <li key={title}>
                      {title} —{" "}
                      {c.modules.some(
                        (m) =>
                          m.title.toLowerCase().replaceAll(",", "") ===
                          title.toLowerCase().replaceAll(",", ""),
                      )
                        ? "Published module below"
                        : "Planned"}
                    </li>
                  ))}
                </ul>
                <p>Project: {stage.project}</p>
                <p>{stage.assessment}</p>
              </section>
            ))}
          </Card>
        )}
        <div className="grid grid-2">
          <Card>
            <h2>What you’ll learn</h2>
            {c.outcomes.map((o) => (
              <p key={o} className="row">
                <Check size={16} className="accent" />
                {o}
              </p>
            ))}
            <h3 style={{ marginTop: 28 }}>Before you begin</h3>
            {c.requirements.map((r) => (
              <p key={r}>{r}</p>
            ))}
          </Card>
          <Card>
            <h2>Course curriculum</h2>
            {c.modules.map((m) => (
              <div key={m.id}>
                <h3>{m.title}</h3>
                <p>{m.completionCriteria}</p>
                {m.lessons.map((l) => (
                  <div className="list-row" key={l.id}>
                    <span className="row tiny">
                      <Play size={13} />
                      {l.title}
                    </span>
                    <span className="tiny muted">{l.durationMinutes} min</span>
                  </div>
                ))}
              </div>
            ))}
          </Card>
        </div>
        <Card>
          <h2>Learner reviews</h2>
          {c.reviews.length ? (
            c.reviews.map((r) => (
              <div className="list-row" key={r.id}>
                <div>
                  <b>
                    {r.user.name} · {r.rating}/5
                  </b>
                  <p>{r.text}</p>
                </div>
              </div>
            ))
          ) : (
            <p>No published reviews yet. Reviews require course participation and moderation.</p>
          )}
          {enrollment && <ReviewForm courseId={c.id} />}
        </Card>
      </div>
    </>
  );
}
