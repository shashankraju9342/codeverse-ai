import { db } from "@/server/db";
import { requireUser } from "@/server/session";
import { assert } from "@/server/errors";
import { courseRequirements, learningRecommendations } from "@/server/course-progress";
import { correlationId, apiFailure } from "@/server/observability";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ courseId: string }> },
) {
  const requestId = correlationId();
  try {
    const user = await requireUser();
    const { courseId } = await params;
    assert(
      await db.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId } } }),
      "Enroll first.",
      403,
    );
    const course = await db.course.findFirst({
      where: { id: courseId, published: true },
      select: {
        id: true,
        title: true,
        slug: true,
        curriculumState: true,
        curriculumVersion: true,
        roadmap: true,
        modules: {
          where: { status: "PUBLISHED" },
          orderBy: { position: "asc" },
          select: {
            id: true,
            title: true,
            stage: true,
            objectives: true,
            prerequisites: true,
            completionCriteria: true,
            projects: { select: { id: true, slug: true, title: true } },
            lessons: {
              where: { status: "PUBLISHED" },
              orderBy: { position: "asc" },
              select: {
                id: true,
                title: true,
                type: true,
                content: true,
                objectives: true,
                resources: true,
                exercises: {
                  where: { evaluationMode: { not: "INTERACTIVE" } },
                  orderBy: { position: "asc" },
                  select: {
                    id: true,
                    title: true,
                    kind: true,
                    language: true,
                    statement: true,
                    starterCode: true,
                    hints: true,
                    examples: true,
                    evaluationMode: true,
                    required: true,
                    submissions: {
                      where: { userId: user.id },
                      orderBy: { createdAt: "desc" },
                      take: 1,
                      select: {
                        id: true,
                        source: true,
                        answer: true,
                        status: true,
                        feedback: true,
                      },
                    },
                  },
                },
                quiz: {
                  select: {
                    id: true,
                    passPercent: true,
                    questions: {
                      orderBy: { position: "asc" },
                      select: {
                        id: true,
                        kind: true,
                        prompt: true,
                        options: true,
                        topic: true,
                        marks: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    assert(course, "Course not found.", 404);
    return Response.json(
      {
        course,
        progress: await courseRequirements(user.id, courseId),
        recommendations: await learningRecommendations(user.id, courseId),
      },
      { headers: { "Cache-Control": "no-store", "X-Request-ID": requestId } },
    );
  } catch (error) {
    return apiFailure(error, requestId, "course-read-failed");
  }
}
