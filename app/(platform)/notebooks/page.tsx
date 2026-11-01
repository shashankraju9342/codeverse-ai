import { Heading } from "@/components/ui";
import { NotebookWorkspace } from "@/features/notebooks/notebook-workspace";
import { pageUser } from "@/server/session";
import { assertStudyContext } from "@/server/notebooks";
import { db } from "@/server/db";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ course?: string; lesson?: string; topic?: string }>;
}) {
  const user = await pageUser();
  const query = await searchParams;
  await assertStudyContext(user.id, query.course, query.lesson);
  const course = query.course
    ? await db.course.findUnique({ where: { id: query.course }, select: { title: true } })
    : null;
  const lesson = query.lesson
    ? await db.lesson.findUnique({ where: { id: query.lesson }, select: { title: true } })
    : null;
  return (
    <>
      <Heading
        title="Your sources. A deeper understanding."
        description="Build a private notebook, find evidence, and turn your materials into study resources."
      />
      <NotebookWorkspace
        context={{
          courseId: query.course,
          lessonId: query.lesson,
          label: lesson?.title ?? course?.title ?? query.topic?.slice(0, 80),
        }}
      />
    </>
  );
}
