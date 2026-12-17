import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Circle, Code2, ListChecks, PlayCircle } from "lucide-react";
import { db } from "@/server/db";
import { pageUser } from "@/server/session";
import { Card, Progress, Badge } from "@/components/ui";
import { Prose } from "@/components/prose";
import { ActionButton } from "@/components/action-button";
import { QuizPlayer, LessonNotes } from "@/features/learning/lesson-tools";
import { ExercisePlayer, LessonVisit } from "@/features/learning/exercise-player";
import { courseRequirements } from "@/server/course-progress";
import { InteractivePlayer } from "@/features/learning/interactive-player";
import { interactiveState } from "@/server/interactive-learning";
import { interactiveSchema } from "@/lib/interactive/schema";
import { canManage } from "@/lib/learning";
import { lessonVideoState } from "@/server/video-learning";
import { formatVideoTime } from "@/lib/video/progress";
import { VideoLesson } from "@/features/learning/video-lesson";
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
              video: {
                include: {
                  videoAsset: { select: { durationSeconds: true } },
                  progress: {
                    where: { userId: user.id },
                    select: { percent: true, completedAt: true, positionSeconds: true },
                  },
                  checkpoints: {
                    where: { archived: false },
                    select: {
                      id: true,
                      required: true,
                      attempts: {
                        where: { userId: user.id, correct: true },
                        select: { id: true },
                        take: 1,
                      },
                    },
                  },
                },
              },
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
  const videoState = await lessonVideoState(user.id, lessonId);
  const videoExercises = lesson.exercises
    .filter((exercise) => exercise.evaluationMode !== "INTERACTIVE")
    .map((exercise) => ({
      id: exercise.id,
      title: exercise.title,
      language: exercise.language,
      statement: exercise.statement,
      starterCode: exercise.starterCode,
      evaluationMode: exercise.evaluationMode,
      lessonId: exercise.lessonId,
      submissions: exercise.submissions.map((submission) => ({
        source: submission.source,
        answer: submission.answer,
        status: submission.status,
        feedback: submission.feedback,
      })),
    }));
  const enrollment = course.enrollments[0];
  const unfinished = lessons.filter((item) => !item.progress.length && item.id !== lessonId);
  const lastLesson = enrollment?.lastLessonId
    ? unfinished.find((item) => item.id === enrollment.lastLessonId)
    : null;
  const inProgressLesson = unfinished
    .filter((item) => {
      const video = item.video?.progress[0];
      return (video?.percent ?? 0) > 0 && !video?.completedAt;
    })
    .sort(
      (a, b) =>
        (b.video?.progress[0]?.percent ?? 0) - (a.video?.progress[0]?.percent ?? 0),
    )[0];
  const resumeLesson = lastLesson ?? inProgressLesson ?? null;
  const interactiveDefinition = lesson.interactive ? interactiveSchema.parse(lesson.interactive) : null;
  const interactive =
    interactiveDefinition &&
    (interactiveDefinition.status === "PUBLISHED" || canManage(user.role))
      ? await interactiveState(user.id, lesson.id)
      : null;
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
          {resumeLesson && resumeLesson.id !== lessonId && (
            <Link
              className="button secondary small"
              href={`/learn/${courseSlug}/${resumeLesson.id}`}
              style={{ margin: "0 10px 12px" }}
            >
              <PlayCircle size={15} /> Resume: {resumeLesson.title}
            </Link>
          )}
          <nav aria-label="Course curriculum">
            {course.modules.map((module) => {
              const moduleDone = module.lessons.filter((item) => item.progress.length).length;
              return (
                <div className="curriculum-module" key={module.id}>
                  <div className="curriculum-module-title">
                    <span>{module.title}</span>
                    <span>
                      {moduleDone}/{module.lessons.length}
                    </span>
                  </div>
                  {module.lessons.map((l) => {
                    const position = lessons.indexOf(l) + 1;
                    const videoProgress = l.video?.progress[0];
                    const videoPercent = videoProgress?.percent ?? 0;
                    const exerciseCount = l.exercises.filter(
                      (exercise) => exercise.evaluationMode !== "INTERACTIVE",
                    ).length;
                    return (
                      <Link
                        key={l.id}
                        className={`lesson-link ${l.id === lessonId ? "active" : ""}`}
                        href={`/learn/${courseSlug}/${l.id}`}
                        aria-current={l.id === lessonId ? "page" : undefined}
                      >
                        {l.progress.length ? (
                          <CheckCircle2 className="green" aria-label="Completed" />
                        ) : videoPercent > 0 && !videoProgress?.completedAt ? (
                          <PlayCircle aria-label="Video in progress" />
                        ) : (
                          <Circle aria-label="Not started" />
                        )}
                        <span>
                          {position}. {l.title}
                          {l.video ? (
                            <span className="lesson-meta">
                              {l.video.videoAsset.durationSeconds
                                ? formatVideoTime(l.video.videoAsset.durationSeconds)
                                : "Video"}
                              {videoPercent > 0 && !l.progress.length
                                ? ` · ${videoPercent}%`
                                : ""}
                            </span>
                          ) : null}
                        </span>
                        <span className="lesson-icons">
                          {l.quiz && <ListChecks size={13} aria-label="Includes a quiz" />}
                          {exerciseCount > 0 && (
                            <Code2 size={13} aria-label={`${exerciseCount} coding exercises`} />
                          )}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </Card>
        <div className="stack" style={{ minWidth: 0, gridTemplateColumns: "minmax(0, 1fr)" }}>
          <Card className="lesson-content">
            <div className="row" style={{ marginBottom: 20 }}>
              <Badge tone="violet">{lesson.type}</Badge>
              <span className="tiny muted">{lesson.durationMinutes} minute lesson</span>
            </div>
            <h1>{lesson.title}</h1>
            {videoState.video && (
              <VideoLesson
                lessonId={lesson.id}
                initial={videoState}
                lessonCompleted={Boolean(lesson.progress.length)}
                showCompletion={!lesson.quiz}
                exercises={videoExercises}
              />
            )}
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
            {interactive && <InteractivePlayer key={`${lesson.id}-${interactive.lesson.version}`} lessonId={lesson.id} initial={interactive} />}
            <Prose content={lesson.content} />
            {lesson.quiz && <QuizPlayer key={lesson.quiz.id} quiz={lesson.quiz} />}
            {lesson.exercises.filter(e => e.evaluationMode !== "INTERACTIVE").map((e) => (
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
              {!lesson.quiz && !videoState.video && (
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
