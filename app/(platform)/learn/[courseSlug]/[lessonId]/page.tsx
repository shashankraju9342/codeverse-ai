import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Circle } from "lucide-react";
import { db } from "@/server/db";
import { pageUser } from "@/server/session";
import { Card, Progress, Badge } from "@/components/ui";
import { Prose } from "@/components/prose";
import { ActionButton } from "@/components/action-button";
import { QuizPlayer, LessonNotes } from "@/features/learning/lesson-tools";
import { ExercisePlayer, LessonVisit } from "@/features/learning/exercise-player";
import { courseRequirements } from "@/server/course-progress";
export default async function LessonPage({
  params,
}: {
  params: Promise<{ courseSlug: string; lessonId: string }>;
}) {
  const user = await pageUser();
  const { courseSlug, lessonId } = await params;
  const course = await db.course.findUnique({
    where: { slug: courseSlug },
    include: {
      enrollments: { where: { userId: user.id } },
      modules: {
        where: { status: "PUBLISHED" },
        orderBy: { position: "asc" },
        include: {
          projects: true,
          lessons: {
            where: { status: "PUBLISHED" },
            orderBy: { position: "asc" },
            include: {
              exercises: {
                orderBy: { position: "asc" },
                include: {
                  submissions: {
                    where: { userId: user.id },
                    orderBy: { createdAt: "desc" },
                    take: 1,
                  },
                },
              },
              progress: { where: { userId: user.id } },
              notes: { where: { userId: user.id } },
              quiz: {
                include: {
                  questions: {
                    orderBy: { position: "asc" },
                    select: { id: true, prompt: true, options: true, kind: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!course || (!course.published && !course.enrollments.length)) notFound();
  const lessons = course.modules.flatMap((m) => m.lessons);
  const lesson = lessons.find((l) => l.id === lessonId);
  if (!lesson) notFound();
  if (!course.enrollments.length)
    return (
      <Card>
        <h1>Make this course part of your journey.</h1>
        <p>Enroll to save your progress, notes and quiz results.</p>
        <ActionButton action="enroll" body={{ courseId: course.id }}>
          Enroll for free
        </ActionButton>
      </Card>
    );
  const index = lessons.indexOf(lesson);
  const requirements = await courseRequirements(user.id, course.id);
  const currentModule = course.modules.find((m) => m.id === lesson.moduleId)!;
  const resources = lesson.resources as { title: string; url: string }[];
  return (
    <>
      <LessonVisit lessonId={lessonId} />
      <Link
        className="button secondary"
        href={`/notebooks?course=${encodeURIComponent(course.id)}&lesson=${encodeURIComponent(lesson.id)}`}
      >
        Study this lesson in an AI notebook
      </Link>
      {/```[\w+#-]+/.test(lesson.content) && (
        <Link
          className="button secondary"
          href={`/practice?lesson=${encodeURIComponent(lessonId)}`}
        >
          Open lesson example in coding workspace
        </Link>
      )}
      <div className="row between wrap" style={{ marginBottom: 24 }}>
        <Link href={`/courses/${courseSlug}`} className="text-link">
          {course.title}
        </Link>
        <div style={{ width: 200 }}>
          <div className="row between tiny muted">
            <span>Published learning activities</span>
            <b>
              {requirements.done}/{requirements.total}
            </b>
          </div>
          <Progress value={requirements.percent} />
        </div>
      </div>
      <div className="lesson-layout">
        <Card className="curriculum">
          <h3>Your course map</h3>
          <nav aria-label="Course curriculum">
            {lessons.map((l, i) => (
              <Link
                key={l.id}
                className={`lesson-link ${l.id === lessonId ? "active" : ""}`}
                href={`/learn/${courseSlug}/${l.id}`}
              >
                {l.progress.length ? <CheckCircle2 className="green" /> : <Circle />}
                <span>
                  {i + 1}. {l.title}
                </span>
              </Link>
            ))}
          </nav>
        </Card>
        <div className="stack">
          <Card className="lesson-content">
            <div className="row" style={{ marginBottom: 20 }}>
              <Badge tone="violet">{lesson.type}</Badge>
              <span className="tiny muted">{lesson.durationMinutes} minute lesson</span>
            </div>
            <h1>{lesson.title}</h1>
            {currentModule.objectives.length > 0 && (
              <details>
                <summary>Module objectives and prerequisites</summary>
                <h2>Before this module</h2>
                <ul>
                  {currentModule.prerequisites.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <h2>Module outcomes</h2>
                <ul>
                  {currentModule.objectives.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              </details>
            )}
            {lesson.objectives.length > 0 && (
              <section>
                <h2>Learning objectives</h2>
                <ul>
                  {lesson.objectives.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              </section>
            )}
            <Prose content={lesson.content} />
            {lesson.quiz && <QuizPlayer key={lesson.quiz.id} quiz={lesson.quiz} />}
            {lesson.exercises.map((e) => (
              <ExercisePlayer
                key={e.id}
                exercise={{
                  id: e.id,
                  title: e.title,
                  kind: e.kind,
                  language: e.language,
                  difficulty: e.difficulty,
                  topic: e.topic,
                  statement: e.statement,
                  starterCode: e.starterCode,
                  hints: e.hints,
                  evaluationMode: e.evaluationMode,
                  required: e.required,
                  latest: e.submissions[0]
                    ? {
                        source: e.submissions[0].source,
                        answer: e.submissions[0].answer,
                        status: e.submissions[0].status,
                        feedback: e.submissions[0].feedback,
                      }
                    : null,
                }}
              />
            ))}
            {Array.isArray(resources) && resources.length > 0 && (
              <section>
                <h2>Further reading</h2>
                {resources
                  .filter((r) => /^https:\/\//.test(r.url))
                  .map((r) => (
                    <p key={r.url}>
                      <a href={r.url} target="_blank" rel="noreferrer">
                        {r.title}
                      </a>
                    </p>
                  ))}
              </section>
            )}
            {currentModule.projects.length > 0 && (
              <section>
                <h2>Apply this module</h2>
                <p>{currentModule.completionCriteria}</p>
                {currentModule.projects.map((p) => (
                  <p key={p.id}>
                    <Link className="text-link" href={"/projects/" + p.slug}>
                      {p.title}
                    </Link>
                  </p>
                ))}
              </section>
            )}
            <div className="lesson-actions">
              {index > 0 ? (
                <Link
                  className="button secondary"
                  href={`/learn/${courseSlug}/${lessons[index - 1].id}`}
                >
                  Previous
                </Link>
              ) : (
                <span />
              )}
              {!lesson.quiz && (
                <ActionButton action="complete-lesson" body={{ lessonId }}>
                  {lesson.progress.length ? "Completed · review again" : "Mark complete · 25 XP"}
                </ActionButton>
              )}
              {index < lessons.length - 1 && (
                <Link
                  className="button secondary"
                  href={`/learn/${courseSlug}/${lessons[index + 1].id}`}
                >
                  Next lesson
                </Link>
              )}
            </div>
          </Card>
          <Card>
            <div className="row between" style={{ marginBottom: 20 }}>
              <h2 style={{ margin: 0 }}>Make it your own</h2>
              <Link
                href={`/ai-tutor?context=${encodeURIComponent(lesson.title)}`}
                className="text-link"
              >
                Ask the tutor
              </Link>
            </div>
            <LessonNotes
              key={lessonId}
              lessonId={lessonId}
              initial={lesson.notes[0]?.text ?? ""}
              bookmarked={lesson.notes[0]?.bookmarked ?? false}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
