import "dotenv/config";
import type { Prisma } from "@prisma/client";
import { db } from "../server/db";

async function main() {
  console.log("Publishing interactive overlays in PostgreSQL database...");

  // 1. Publish data-structures-2
  const dsaLesson = await db.lesson.findUnique({ where: { id: "data-structures-2" } });
  if (dsaLesson?.interactive) {
    const dsaJson = dsaLesson.interactive as Record<string, unknown>;
    dsaJson.status = "PUBLISHED";
    await db.lesson.update({
      where: { id: "data-structures-2" },
      data: { interactive: dsaJson as Prisma.InputJsonValue },
    });
    console.log("✓ data-structures-2 interactive status set to PUBLISHED");
  }

  // 2. Publish python-control-flow-loops
  const pyLesson = await db.lesson.findUnique({ where: { id: "python-control-flow-loops" } });
  if (pyLesson?.interactive) {
    const pyJson = pyLesson.interactive as Record<string, unknown>;
    pyJson.status = "PUBLISHED";
    await db.lesson.update({
      where: { id: "python-control-flow-loops" },
      data: { interactive: pyJson as Prisma.InputJsonValue },
    });
    console.log("✓ python-control-flow-loops interactive status set to PUBLISHED");
  }

  // 3. Upgrade user accounts to SUPER_ADMIN so preview/staff access is unrestricted
  const users = await db.user.findMany({
    where: {
      OR: [
        { email: { contains: "shashank" } },
        { email: { contains: "supreet" } },
        { email: "student@example.com" },
        { email: "admin@example.com" },
      ],
    },
  });

  const courses = await db.course.findMany({
    where: { slug: { in: ["data-structures", "python-foundations"] } },
  });

  for (const u of users) {
    await db.user.update({
      where: { id: u.id },
      data: { role: "SUPER_ADMIN" },
    });
    console.log(`✓ Upgraded ${u.email} to SUPER_ADMIN`);

    for (const c of courses) {
      await db.enrollment.upsert({
        where: { userId_courseId: { userId: u.id, courseId: c.id } },
        create: { userId: u.id, courseId: c.id },
        update: {},
      });
      console.log(`  ✓ Enrolled ${u.email} in ${c.slug}`);
    }
  }

  console.log("\nDatabase update completed successfully!");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });

