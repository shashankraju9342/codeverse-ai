import { Heading } from "@/components/ui";
import { Playground } from "@/features/learning/playground";
import { getUser, pageUser } from "@/server/session";
import { AppError } from "@/server/errors";
import { ideCatalog, ideExercise } from "@/server/ide";
import { db } from "@/server/db";
import { notFound } from "next/navigation";
import { languageId } from "@/lib/ide/languages";
import { notebookExample } from "@/server/notebooks";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    exercise?: string;
    lesson?: string;
    notebook?: string;
    resource?: string;
    block?: string;
    example?: string;
  }>;
}) {
  const query = await searchParams;
  const user =
    query.exercise || query.lesson || query.notebook ? await pageUser() : await getUser();
  let exercise;
  if (query.exercise) {
    try {
      exercise = await ideExercise(user!.id, query.exercise);
    } catch (error) {
      if (error instanceof AppError && error.status === 404) notFound();
      throw error;
    }
  }
  let lessonStarter;
  if (query.lesson && !exercise) {
    const lesson = await db.lesson.findFirst({
      where: {
        id: query.lesson,
        status: "PUBLISHED",
        module: {
          status: "PUBLISHED",
          course: { published: true, enrollments: { some: { userId: user!.id } } },
        },
      },
      select: {
        content: true,
        title: true,
        module: { select: { course: { select: { skills: true } } } },
      },
    });
    if (!lesson) notFound();
    const code = /```([\w+#-]+)\s*\n([\s\S]*?)```/.exec(lesson.content);
    if (code && languageId(code[1]))
      lessonStarter = {
        language: code[1],
        code: code[2].trim(),
        title: lesson.title,
        web:
          languageId(code[1]) === "javascript" &&
          lesson.module.course.skills.some((skill) => /^(html|css)$/i.test(skill)),
      };
  } else if (query.notebook && !exercise) {
    try {
      lessonStarter = await notebookExample(
        user!.id,
        query.notebook,
        query.resource ?? "",
        query.block ?? "0",
        query.example ?? "0",
      );
    } catch (error) {
      if (error instanceof AppError && error.status === 404) notFound();
      throw error;
    }
  }
  return (
    <>
      <Heading
        title="A small space for big ideas."
        description="Experiment, change one thing, and see what happens."
      />
      <Playground
        key={
          query.exercise ??
          query.lesson ??
          (query.notebook
            ? `${query.notebook}/${query.resource}/${query.block}/${query.example}`
            : "workspace")
        }
        catalog={await ideCatalog()}
        authenticated={Boolean(user)}
        exercise={exercise}
        lessonStarter={lessonStarter}
      />
    </>
  );
}
