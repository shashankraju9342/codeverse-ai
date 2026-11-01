import "dotenv/config";
import { db } from "../server/db";
console.log(
  JSON.stringify({
    courses: await db.course.count({ where: { published: true } }),
    lessons: await db.lesson.count(),
    subjects: await db.gateSubject.count(),
    topics: await db.gateTopic.count(),
    questions: await db.gateQuestion.count(),
    projects: await db.project.count(),
  }),
);
await db.$disconnect();
