import { z } from "zod";
import { db } from "@/server/db";
import { assert } from "@/server/errors";
import { profileSchema } from "@/server/validation";
import { tutor } from "@/services/ai";
import { transaction } from "@/server/transactions";

const id = z.string().min(1).max(120);

export async function handleUserAction(
  user: { id: string; profile?: { saveConversations?: boolean } | null },
  action: string,
  body: unknown,
): Promise<unknown> {
  const userId = user.id;

  switch (action) {
    case "profile": {
      const b = profileSchema.parse(body);
      const { name, ...profile } = b;
      return transaction(async (tx) => {
        await tx.user.update({ where: { id: userId }, data: { name } });
        return tx.profile.upsert({
          where: { userId },
          create: { userId, ...profile, onboardingComplete: true },
          update: { ...profile, onboardingComplete: true },
        });
      });
    }

    case "note": {
      const b = z
        .object({ lessonId: id, text: z.string().max(15000), bookmarked: z.boolean() })
        .parse(body);
      const lesson = await db.lesson.findUnique({
        where: { id: b.lessonId },
        include: { module: true },
      });
      assert(
        lesson &&
          (await db.enrollment.findUnique({
            where: { userId_courseId: { userId, courseId: lesson.module.courseId } },
          })),
        "Enroll first",
        403,
      );
      return db.userNote.upsert({
        where: { userId_lessonId: { userId, lessonId: b.lessonId } },
        create: { userId, ...b },
        update: b,
      });
    }

    case "notification": {
      const b = z.object({ id }).parse(body);
      return db.notification.updateMany({
        where: { id: b.id, userId },
        data: { read: true },
      });
    }

    case "project": {
      const b = z
        .object({
          projectId: id,
          milestones: z.array(z.number().int().min(0)).max(20),
          githubUrl: z.union([z.url({ protocol: /^https$/ }), z.literal("")]),
          liveUrl: z.union([z.url({ protocol: /^https$/ }), z.literal("")]),
          description: z.string().max(5000),
          submit: z.boolean(),
        })
        .parse(body);
      const p = await db.project.findUnique({
        where: { id: b.projectId },
        include: { module: { include: { course: true } } },
      });
      assert(p, "Project not found", 404);
      if (p.module) {
        assert(
          p.module.status === "PUBLISHED" && p.module.course.published,
          "Project not found",
          404,
        );
        assert(
          await db.enrollment.findUnique({
            where: { userId_courseId: { userId, courseId: p.module.courseId } },
          }),
          "Enroll in the course first.",
          403,
        );
      }
      assert(
        b.milestones.every((n) => n < p.milestones.length),
        "Invalid milestone",
      );
      if (b.submit) {
        assert(
          b.githubUrl &&
            new Set(b.milestones).size === p.milestones.length &&
            b.description.length >= 30,
          "Complete all milestones, add a repository and describe your work (30+ characters).",
        );
      }
      const data = {
        milestones: b.milestones,
        githubUrl: b.githubUrl || null,
        liveUrl: b.liveUrl || null,
        description: b.description,
        approved: false,
        feedback: "",
        reviewedAt: null,
        submittedAt: b.submit ? new Date() : null,
      };
      return db.projectSubmission.upsert({
        where: { userId_projectId: { userId, projectId: b.projectId } },
        create: { userId, projectId: b.projectId, ...data },
        update: data,
      });
    }

    case "review": {
      const b = z
        .object({
          courseId: id,
          rating: z.number().int().min(1).max(5),
          text: z.string().min(20).max(2000),
        })
        .parse(body);
      const total = await db.lesson.count({ where: { module: { courseId: b.courseId } } });
      const done = await db.lessonProgress.count({
        where: { userId, lesson: { module: { courseId: b.courseId } } },
      });
      assert(
        total > 0 && done / total >= 0.5,
        "Complete at least half the course before reviewing.",
      );
      return db.review.upsert({
        where: { userId_courseId: { userId, courseId: b.courseId } },
        create: { userId, ...b },
        update: { ...b, approved: false },
      });
    }

    case "tutor": {
      const b = z
        .object({
          messages: z
            .array(
              z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }),
            )
            .min(1)
            .max(20),
          context: z.string().max(1000),
          mode: z.enum([
            "Explain Concept",
            "Give Hint",
            "Simplify",
            "Quiz Me",
            "Debug Code",
            "Study Plan",
            "GATE Mentor",
          ]),
        })
        .parse(body);
      const reply = await tutor().reply(b.messages, b.context, b.mode);
      if (user.profile?.saveConversations) {
        await db.conversation.create({
          data: {
            userId,
            title: b.messages[0].content.slice(0, 70),
            messages: [...b.messages, { role: "assistant", content: reply }],
          },
        });
      }
      return { reply };
    }

    case "conversations-delete": {
      return db.conversation.deleteMany({ where: { userId } });
    }

    default:
      return null;
  }
}

