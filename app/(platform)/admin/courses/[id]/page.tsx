import { QuizEditor } from "@/features/admin/question-editor";
import { adminPageUser } from "@/server/session";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { Heading, Card } from "@/components/ui";
import { CourseForm, ModuleForm, LessonForm } from "@/features/admin/admin-forms";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { moduleQuality } from "@/server/course-quality";
import { TypedQuizEditor } from "@/features/admin/learning-review";
import { VideoEditor } from "@/features/admin/video-editor";
import { fullVideoForAdmin } from "@/server/video-learning";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await adminPageUser();
  const { id } = await params;
  const [course, categories] = await Promise.all([
    db.course.findUnique({
      where: { id },
      include: {
        modules: {
          orderBy: { position: "asc" },
          include: {
            lessons: {
              orderBy: { position: "asc" },
              include: {
                quiz: { include: { questions: { orderBy: { position: "asc" } } } },
                exercises: {
                  orderBy: { position: "asc" },
                  select: { id: true, title: true, evaluationMode: true },
                },
              },
            },
          },
        },
      },
    }),
    db.category.findMany(),
  ]);
  if (!course) notFound();
  const checks = await Promise.all(course.modules.map((m) => moduleQuality(m.id)));
  const videos = new Map(
    await Promise.all(
      course.modules
        .flatMap((module) => module.lessons)
        .map(async (lesson) => [lesson.id, await fullVideoForAdmin(lesson.id)] as const),
    ),
  );
  return (
    <>
      <Heading
        title={course.title}
        description="Article and resource content is rendered as safe text and code blocks."
      />
      <p>
        <Link href="/admin/learning-reviews">Review exercises and course projects</Link>
      </p>
      <div className="grid grid-2">
        <Card>
          <h2>Course details</h2>
          <CourseForm categories={categories} initial={course} />
        </Card>
        <div className="stack">
          <Card>
            <h2>Add a module</h2>
            <ModuleForm courseId={id} />
          </Card>
          {course.modules.map((m) => (
            <Card key={m.id}>
              <h2>{m.title}</h2>
              <p>
                Publication status: {m.status}. Lessons in unpublished modules are unavailable to
                students.
              </p>
              <div className="row wrap">
                {["DRAFT", "REVIEW", "PUBLISHED", "NEEDS_REVISION"].map((status) => (
                  <ActionButton
                    key={status}
                    action="admin-module-status"
                    body={{ id: m.id, status }}
                  >
                    {status.replaceAll("_", " ")}
                  </ActionButton>
                ))}
              </div>
              <details>
                <summary>Content quality checks</summary>
                {checks
                  .find((c) => c.module.id === m.id)
                  ?.issues.map((issue) => (
                    <p key={issue}>{issue}</p>
                  ))}
                <p>
                  Automated checks support editorial review; they do not prove instructional
                  accuracy.
                </p>
              </details>
              {m.lessons.map((l) => (
                <details key={l.id} style={{ marginBottom: 20 }}>
                  <summary>
                    {l.position + 1}. {l.title} · {l.type}
                  </summary>
                  {l.type === "ARTICLE" || l.type === "RESOURCE" ? (
                    <>
                      <LessonForm moduleId={m.id} initial={l} />
                      <details>
                        <summary>Convert to knowledge check</summary>
                        <QuizEditor lessonId={l.id} initial={l.quiz} />
                      </details>
                    </>
                  ) : l.quiz?.questions.some((q) => q.kind !== "MCQ") ? (
                    <TypedQuizEditor
                      lessonId={l.id}
                      initial={{ passPercent: l.quiz.passPercent, questions: l.quiz.questions }}
                    />
                  ) : (
                    <QuizEditor lessonId={l.id} initial={l.quiz} />
                  )}
                  <VideoEditor
                    lessonId={l.id}
                    lessonTitle={l.title}
                    initial={videos.get(l.id) ?? null}
                    exercises={l.exercises}
                  />
                </details>
              ))}
              <details>
                <summary className="accent">Add an article lesson</summary>
                <LessonForm moduleId={m.id} />
              </details>
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
