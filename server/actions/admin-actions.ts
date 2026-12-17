import { z } from "zod";
import { db } from "@/server/db";
import { assert } from "@/server/errors";
import { requireAdmin } from "@/server/session";
import { changeModuleStatus } from "@/server/course-quality";
import { validateImport, importQuestions } from "@/server/imports";
import { saveQuestion, saveQuiz } from "@/server/content";
import { transaction, grantXP, award } from "@/server/transactions";
import { awardCourseCompletion } from "@/server/learning";
import { changeInteractiveStatus } from "@/server/interactive-quality";
import {
  removeLessonCheckpoint,
  removeLessonVideo,
  saveLessonCheckpoint,
  saveLessonVideo,
} from "@/server/video-content";

const id = z.string().min(1).max(120);

export async function handleAdminAction(
  actionUser: { id: string; role: string },
  action: string,
  body: unknown,
): Promise<unknown> {
  // All actions in this domain strictly enforce administrator privileges
  await requireAdmin();
  const userId = actionUser.id;

  switch (action) {
    case "admin-interactive-status": {
      const b = z.object({ lessonId: id, status: z.enum(["DRAFT", "REVIEW", "PUBLISHED"]) }).strict().parse(body);
      return changeInteractiveStatus(userId, b.lessonId, b.status);
    }
    case "admin-module-status": {
      const b = z
        .object({ id, status: z.enum(["DRAFT", "REVIEW", "PUBLISHED", "NEEDS_REVISION"]) })
        .parse(body);
      return changeModuleStatus(userId, b.id, b.status);
    }

    case "admin-exercise-review": {
      const b = z
        .object({ id, passed: z.boolean(), feedback: z.string().min(20).max(5000) })
        .parse(body);
      return transaction(async (tx) => {
        const s = await tx.exerciseSubmission.findUniqueOrThrow({
          where: { id: b.id },
          include: { exercise: { include: { lesson: { include: { module: true } } } } },
        });
        assert(s.status === "PENDING_REVIEW", "Only a pending submission can be reviewed.", 409);
        assert(s.userId !== userId, "You cannot review your own submission.", 403);
        await tx.$queryRaw`SELECT id FROM "User" WHERE id=${s.userId} FOR UPDATE`;
        const updated = await tx.exerciseSubmission.update({
          where: { id: s.id },
          data: {
            status: b.passed ? "PASSED" : "REVISION",
            feedback: b.feedback,
            reviewedAt: new Date(),
          },
        });
        await tx.auditLog.create({
          data: {
            userId,
            action: "REVIEW_EXERCISE",
            entity: "ExerciseSubmission",
            entityId: s.id,
          },
        });
        await awardCourseCompletion(tx, s.userId, s.exercise.lesson.module.courseId);
        return updated;
      });
    }

    case "admin-import-preview": {
      const b = body as { rows?: unknown };
      return validateImport(z.array(z.unknown()).max(200).parse(b.rows));
    }

    case "admin-import": {
      const b = body as { rows?: unknown };
      return importQuestions(userId, z.array(z.unknown()).max(200).parse(b.rows));
    }

    case "admin-question-save": {
      const b = body as { id?: unknown; question?: unknown };
      return saveQuestion(userId, id.parse(b.id), b.question);
    }

    case "admin-quiz": {
      return saveQuiz(userId, body);
    }

    case "admin-report": {
      const b = z.object({ id }).parse(body);
      return transaction(async (tx) => {
        await tx.questionReport.update({ where: { id: b.id }, data: { resolved: true } });
        return tx.auditLog.create({
          data: {
            userId,
            action: "RESOLVE_REPORT",
            entity: "QuestionReport",
            entityId: b.id,
          },
        });
      });
    }

    case "admin-publish": {
      const b = z.object({ id, published: z.boolean() }).parse(body);
      return transaction(async (tx) => {
        const course = await tx.course.findUnique({
          where: { id: b.id },
          include: { modules: { include: { lessons: true } } },
        });
        assert(course, "Course not found", 404);
        if (b.published) {
          assert(
            course.modules.some(
              (m) => m.status === "PUBLISHED" && m.lessons.some((l) => l.status === "PUBLISHED"),
            ),
            "Publish a reviewed module before publishing this course.",
          );
        }
        const c = await tx.course.update({
          where: { id: b.id },
          data: { published: b.published },
        });
        await tx.auditLog.create({
          data: {
            userId,
            action: b.published ? "PUBLISH" : "UNPUBLISH",
            entity: "Course",
            entityId: b.id,
          },
        });
        return c;
      });
    }

    case "admin-course": {
      const b = z
        .object({
          id: id.optional(),
          title: z.string().min(5).max(150),
          slug: z.string().regex(/^[a-z0-9-]+$/),
          subtitle: z.string().min(10).max(300),
          description: z.string().min(30).max(10000),
          categoryId: id,
          level: z.enum(["Beginner", "Intermediate", "Advanced"]),
          durationMinutes: z.coerce.number().int().min(10),
          skills: z.array(z.string()).max(20),
          outcomes: z.array(z.string()).max(20),
          requirements: z.array(z.string()).max(20),
        })
        .parse(body);
      const { id: courseId, ...data } = b;
      return transaction(async (tx) => {
        const c = courseId
          ? await tx.course.update({ where: { id: courseId }, data })
          : await tx.course.create({ data });
        await tx.auditLog.create({
          data: { userId, action: "SAVE", entity: "Course", entityId: c.id },
        });
        return c;
      });
    }

    case "admin-lesson": {
      const b = z
        .object({
          id: id.optional(),
          moduleId: id,
          title: z.string().min(3),
          content: z.string().min(20).max(50000),
          position: z.coerce.number().int().min(0),
          durationMinutes: z.coerce.number().int().positive(),
          type: z.enum(["ARTICLE", "RESOURCE"]),
        })
        .parse(body);
      const { id: lessonId, ...data } = b;
      return transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Module" WHERE id=${data.moduleId} FOR UPDATE`;
        const currentModule = await tx.module.findUniqueOrThrow({
          where: { id: data.moduleId },
          include: { course: true },
        });
        const status =
          currentModule.course.curriculumVersion > 1 ? "NEEDS_REVISION" : "PUBLISHED";
        const l = lessonId
          ? await tx.lesson.update({ where: { id: lessonId }, data: { ...data, status } })
          : await tx.lesson.create({ data: { ...data, status: "DRAFT" } });
        if (currentModule.course.curriculumVersion > 1) {
          await tx.module.update({
            where: { id: currentModule.id },
            data: { status: "NEEDS_REVISION" },
          });
        }
        await tx.auditLog.create({
          data: { userId, action: "SAVE", entity: "Lesson", entityId: l.id },
        });
        return l;
      });
    }

    case "admin-module": {
      const b = z
        .object({
          courseId: id,
          title: z.string().min(3),
          position: z.coerce.number().int().min(0),
        })
        .parse(body);
      return db.module.create({ data: { ...b, status: "DRAFT" } });
    }

    case "admin-video-save": {
      const lessonId = z.object({ lessonId: id }).parse(body).lessonId;
      const result = await saveLessonVideo(body);
      await db.auditLog.create({
        data: { userId, action: "SAVE_VIDEO", entity: "LessonVideo", entityId: lessonId },
      });
      return result;
    }

    case "admin-video-remove": {
      const b = z.object({ lessonId: id }).strict().parse(body);
      const result = await removeLessonVideo(b.lessonId);
      await db.auditLog.create({
        data: { userId, action: "REMOVE_VIDEO", entity: "LessonVideo", entityId: b.lessonId },
      });
      return result;
    }

    case "admin-video-checkpoint-save": {
      const result = await saveLessonCheckpoint(body);
      await db.auditLog.create({
        data: {
          userId,
          action: "SAVE_VIDEO_CHECKPOINT",
          entity: "LessonCheckpoint",
          entityId: result.checkpointId,
        },
      });
      return result;
    }

    case "admin-video-checkpoint-remove": {
      const b = z.object({ lessonId: id, checkpointId: id }).strict().parse(body);
      const result = await removeLessonCheckpoint(b.lessonId, b.checkpointId);
      await db.auditLog.create({
        data: {
          userId,
          action: "ARCHIVE_VIDEO_CHECKPOINT",
          entity: "LessonCheckpoint",
          entityId: b.checkpointId,
        },
      });
      return result;
    }

    case "admin-test": {
      const b = z
        .object({
          title: z.string().min(5),
          description: z.string().min(10),
          durationMinutes: z.coerce.number().int().min(1).max(300),
          questionIds: z.array(id).min(1).max(100),
        })
        .parse(body);
      const ids = [...new Set(b.questionIds)];
      assert(
        (await db.gateQuestion.count({ where: { id: { in: ids }, status: "VERIFIED" } })) ===
          ids.length,
        "Use verified questions only",
      );
      return transaction(async (tx) => {
        const test = await tx.gateTest.create({
          data: {
            title: b.title,
            description: b.description,
            durationMinutes: b.durationMinutes,
            branchId: "CS",
            published: true,
            questions: { create: ids.map((questionId, position) => ({ questionId, position })) },
          },
        });
        await tx.auditLog.create({
          data: { userId, action: "CREATE", entity: "GateTest", entityId: test.id },
        });
        return test;
      });
    }

    case "admin-question-status": {
      const b = z
        .object({ id, status: z.enum(["DRAFT", "REVIEW", "VERIFIED", "ARCHIVED"]) })
        .parse(body);
      return transaction(async (tx) => {
        const q = await tx.gateQuestion.update({
          where: { id: b.id },
          data: { status: b.status, reviewerId: userId, reviewedAt: new Date() },
        });
        await tx.auditLog.create({
          data: { userId, action: b.status, entity: "GateQuestion", entityId: b.id },
        });
        return q;
      });
    }

    case "admin-role": {
      assert(actionUser.role === "SUPER_ADMIN", "Super administrator access required", 403);
      const b = z.object({ id, role: z.enum(["STUDENT", "INSTRUCTOR", "ADMIN"]) }).parse(body);
      assert(b.id !== userId, "You cannot change your own role.");
      return transaction(async (tx) => {
        const target = await tx.user.findUnique({ where: { id: b.id } });
        assert(
          target && target.role !== "SUPER_ADMIN",
          "Cannot modify a super administrator",
          403,
        );
        await tx.user.update({ where: { id: b.id }, data: { role: b.role } });
        await tx.session.deleteMany({ where: { userId: b.id } });
        return tx.auditLog.create({
          data: { userId, action: "ROLE_" + b.role, entity: "User", entityId: b.id },
        });
      });
    }

    case "admin-review": {
      const b = z.object({ id, approved: z.boolean() }).parse(body);
      return db.review.update({ where: { id: b.id }, data: { approved: b.approved } });
    }

    case "admin-project": {
      const b = z
        .object({ id, approved: z.boolean(), feedback: z.string().max(5000).default("") })
        .parse(body);
      return transaction(async (tx) => {
        const s = await tx.projectSubmission.findUniqueOrThrow({
          where: { id: b.id },
          include: { project: { include: { module: true } } },
        });
        assert(s.submittedAt, "Project has not been submitted");
        assert(s.userId !== userId, "You cannot review your own submission.", 403);
        if (s.project.module) {
          assert(
            b.feedback.trim().length >= 20,
            "Provide specific rubric feedback (20+ characters).",
          );
        }
        if (b.approved) {
          await grantXP(tx, s.userId, "PROJECT", s.projectId, s.project.xp);
          await award(tx, s.userId, "project-builder");
        }
        await tx.auditLog.create({
          data: {
            userId,
            action: b.approved ? "APPROVE" : "REJECT",
            entity: "ProjectSubmission",
            entityId: b.id,
          },
        });
        const reviewed = await tx.projectSubmission.update({
          where: { id: b.id },
          data: { approved: b.approved, reviewedAt: new Date(), feedback: b.feedback },
        });
        if (s.project.module) {
          await awardCourseCompletion(tx, s.userId, s.project.module.courseId);
        }
        return reviewed;
      });
    }

    default:
      return null;
  }
}

