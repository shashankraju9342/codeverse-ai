import Link from "next/link";
import { db } from "@/server/db";
import { pageUser } from "@/server/session";
import { Heading, CourseCard, Empty, Card } from "@/components/ui";
import { courseRequirements, learningRecommendations } from "@/server/course-progress";
export default async function MyLearning({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await pageUser();
  const { tab = "progress" } = await searchParams;
  const enrollments = await db.enrollment.findMany({
    where: {
      userId: user.id,
      ...(tab === "completed"
        ? { completedAt: { not: null }, course: { curriculumState: { not: "PARTIAL" } } }
        : tab === "saved"
          ? { saved: true }
          : { OR: [{ completedAt: null }, { course: { curriculumState: "PARTIAL" } }] }),
    },
    include: {
      course: {
        include: {
          modules: {
            include: { lessons: { include: { progress: { where: { userId: user.id } } } } },
          },
        },
      },
    },
  });
  const summaries = await Promise.all(
    enrollments.map(async (e) => ({
      requirements: await courseRequirements(user.id, e.courseId),
      recommendations: await learningRecommendations(user.id, e.courseId),
    })),
  );
  return (
    <>
      <Heading
        title="Your learning, in motion."
        description="Pick up where you left off. Every lesson counts."
      />
      <div className="tabs">
        {[
          ["progress", "In progress"],
          ["completed", "Completed"],
          ["saved", "Saved"],
        ].map(([v, l]) => (
          <Link className={tab === v ? "active" : ""} key={v} href={`/my-learning?tab=${v}`}>
            {l}
          </Link>
        ))}
      </div>
      {enrollments.length ? (
        <div className="grid grid-3">
          {enrollments.map((e, index) => {
            const { requirements, recommendations } = summaries[index];
            const upcoming = e.course.modules
              .filter((m) => m.status === "PUBLISHED")
              .flatMap((m) => m.lessons)
              .find((l) => l.status === "PUBLISHED" && l.type === "QUIZ" && !l.progress.length);
            return (
              <div key={e.id} className="stack">
                <CourseCard course={e.course} progress={requirements.percent} />
                <Card>
                  <p>
                    {requirements.completedModules}/{requirements.modules.length} published modules
                    complete.
                  </p>
                  {e.course.curriculumState === "PARTIAL" && (
                    <p>Full course in development. Progress covers published requirements.</p>
                  )}
                  {requirements.resumeLessonId && (
                    <Link
                      className="button secondary"
                      href={"/learn/" + e.course.slug + "/" + requirements.resumeLessonId}
                    >
                      Continue learning
                    </Link>
                  )}
                  {requirements.modules.map((m) => (
                    <p key={m.id}>
                      {m.title}: {m.exercisesDone}/{m.exercises} required exercises;{" "}
                      {m.projectsDone}/{m.projects} approved projects.
                    </p>
                  ))}
                  {upcoming && (
                    <p>
                      Upcoming assessment:{" "}
                      <Link href={"/learn/" + e.course.slug + "/" + upcoming.id}>
                        {upcoming.title}
                      </Link>
                    </p>
                  )}
                  {recommendations.map((r) => (
                    <p key={r.exerciseId}>
                      <Link href={"/learn/" + e.course.slug + "/" + r.lessonId}>
                        Practice {r.topic}
                      </Link>{" "}
                      — latest checked response needs revision.
                    </p>
                  ))}
                </Card>
              </div>
            );
          })}
        </div>
      ) : (
        <Empty
          title={
            tab === "completed" ? "Your next finish line is ahead." : "A fresh page in your story."
          }
          description="Explore the catalog and start a course that sparks your curiosity."
          href="/courses"
        />
      )}
      {tab === "completed" && (
        <Link className="button secondary" href="/certificates">
          View certificates
        </Link>
      )}
    </>
  );
}
