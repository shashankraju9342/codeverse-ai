import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { getUser } from "@/server/session";
import { Heading, Card, Badge } from "@/components/ui";
import { ProjectForm } from "@/features/projects/project-form";
import { Prose } from "@/components/prose";
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getUser();
  const project = await db.project.findUnique({
    where: { slug },
    include: {
      module: { include: { course: true } },
      submissions: { where: { userId: user?.id ?? "" } },
    },
  });
  if (!project) notFound();
  if (project.module && (project.module.status !== "PUBLISHED" || !project.module.course.published))
    notFound();
  const submission = project.submissions[0];
  const enrolled =
    !project.module ||
    (user &&
      (await db.enrollment.findUnique({
        where: { userId_courseId: { userId: user.id, courseId: project.module.courseId } },
      })));
  const brief = project.brief as Record<string, string | string[]>;
  return (
    <>
      <Heading
        eyebrow={`${project.level} · ${project.hours} hours`}
        title={project.title}
        description={project.description}
      />
      {project.module && (
        <p>
          <Link href={"/courses/" + project.module.course.slug}>
            Back to {project.module.course.title}
          </Link>
        </p>
      )}
      {Object.keys(brief).length > 0 && (
        <Card>
          <h2>Project brief</h2>
          {Object.entries(brief)
            .filter(([key]) => key !== "guide")
            .map(([key, value]) => (
              <section key={key} style={{ overflowWrap: "anywhere" }}>
                <h3>{key.replace(/([A-Z])/g, " $1")}</h3>
                {Array.isArray(value) ? (
                  <ul>
                    {value.map((v) => (
                      <li key={v}>{v}</li>
                    ))}
                  </ul>
                ) : (
                  <p>{value}</p>
                )}
              </section>
            ))}
        </Card>
      )}
      {typeof brief.guide === "string" && (
        <Card>
          <h2>Guided project start</h2>
          <Prose content={brief.guide} />
        </Card>
      )}
      <div className="grid grid-2">
        <Card>
          {submission?.submittedAt && (
            <p>
              <Badge tone={submission.approved ? "green" : "violet"}>
                {submission.approved
                  ? "Approved"
                  : submission.reviewedAt
                    ? "Needs revision"
                    : "Awaiting review"}
              </Badge>
            </p>
          )}
          {submission?.feedback && <p role="status">Reviewer feedback: {submission.feedback}</p>}
          {user && enrolled ? (
            <ProjectForm
              projectId={project.id}
              milestones={project.milestones}
              initial={
                submission
                  ? {
                      milestones: submission.milestones,
                      githubUrl: submission.githubUrl,
                      liveUrl: submission.liveUrl,
                      description: submission.description,
                    }
                  : null
              }
            />
          ) : (
            <>
              <h2>Your project brief</h2>
              {project.milestones.map((m) => (
                <p key={m}>{m}</p>
              ))}
              <Link
                href={project.module ? "/courses/" + project.module.course.slug : "/sign-up"}
                className="button primary"
              >
                {user ? "Enroll in the course to submit" : "Create account to build"}
              </Link>
            </>
          )}
        </Card>
        <div className="stack" style={{ alignContent: "start" }}>
          <Card>
            <h2>What a strong submission includes</h2>
            {project.rubric.map((r) => (
              <p key={r}>✓ {r}</p>
            ))}
          </Card>
          <Card>
            <h2>Resources</h2>
            <p>
              Use the foundation courses and coding playground to work through the concepts before
              submitting.
            </p>
            <div className="row wrap">
              <Link className="button secondary" href="/courses">
                Explore courses
              </Link>
              <Link className="button secondary" href="/practice">
                Open playground
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
