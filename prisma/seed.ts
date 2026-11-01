import "dotenv/config";
import { hashPassword } from "better-auth/crypto";
import { db } from "../server/db";
import { questionHash } from "../server/imports";
import { slugify } from "../lib/utils";
import { courseContent, subjects, practiceQuestions } from "./content";
import type { QuestionType } from "@prisma/client";
const contentOnly = process.argv.includes("--content-only");
if (process.env.NODE_ENV === "production" && !contentOnly)
  throw new Error(
    "Demo seeding is disabled in production. Use db:seed-content for content without demo accounts.",
  );
const password = process.env.DEMO_PASSWORD;
if (!contentOnly) {
  if (!password || password.length < 12)
    throw new Error("Set a development-only DEMO_PASSWORD of at least 12 characters.");
  for (const [id, email, name, role] of [
    ["demo-student", "student@example.com", "Alex Morgan", "STUDENT"],
    ["demo-admin", "admin@example.com", "Codeverse Admin", "SUPER_ADMIN"],
  ] as const) {
    await db.user.upsert({
      where: { email },
      create: {
        id,
        email,
        name,
        emailVerified: true,
        role,
        profile: { create: { goals: ["Coding", "GATE"], onboardingComplete: true } },
      },
      update: {},
    });
    await db.account.upsert({
      where: { providerId_accountId: { providerId: "credential", accountId: id } },
      create: {
        id: `account-${id}`,
        userId: id,
        providerId: "credential",
        accountId: id,
        password: await hashPassword(password),
      },
      update: {},
    });
  }
}
for (const [id, title, description] of [
  ["seven-day-streak", "One week strong", "Practice on seven consecutive days"],
  ["thirty-day-streak", "A month of momentum", "Practice on thirty consecutive days"],
])
  await db.achievement.upsert({
    where: { id },
    create: { id, title, description, icon: "Flame" },
    update: {},
  });
for (const [id, title, description, icon] of [
  ["first-step", "First step", "Complete your first lesson", "Footprints"],
  [
    "course-finisher",
    "Course finisher",
    "Complete every lesson and pass its quiz",
    "GraduationCap",
  ],
  ["perfect-score", "Perfect score", "Score 100% on a course quiz", "Star"],
  ["gate-beginner", "GATE explorer", "Submit your first GATE practice answer", "Orbit"],
  ["project-builder", "Project builder", "Have a project approved by a reviewer", "Blocks"],
])
  await db.achievement.upsert({
    where: { id },
    create: { id, title, description, icon },
    update: {},
  });
for (const c of courseContent) {
  const category = await db.category.upsert({
    where: { slug: slugify(c.category) },
    create: { slug: slugify(c.category), name: c.category },
    update: {},
  });
  await db.course.upsert({
    where: { slug: c.slug },
    update: {},
    create: {
      id: c.slug,
      slug: c.slug,
      title: c.title,
      subtitle: c.subtitle,
      description: `${c.subtitle} This introductory course combines three concise reading lessons with a knowledge check. Work through the examples, keep notes and apply the concepts in a project.`,
      categoryId: category.id,
      skills: c.skills,
      outcomes: [
        `Explain the foundations of ${c.skills[0]}`,
        "Trace worked examples and recognize common mistakes",
        "Apply your knowledge in a practical exercise",
      ],
      requirements: ["A browser and a willingness to practice"],
      durationMinutes: 55,
      color: c.color,
      published: true,
      modules: {
        create: {
          id: `${c.slug}-module`,
          title: "Foundations",
          position: 0,
          lessons: {
            create: [
              ...c.lessons.map((l, i) => ({
                id: `${c.slug}-${i + 1}`,
                title: l.title,
                content: l.content,
                position: i,
                durationMinutes: 15,
                preview: i === 0,
              })),
              {
                id: `${c.slug}-quiz`,
                title: "Knowledge checkpoint",
                content: "Apply what you have learned. Pass the checkpoint to complete the course.",
                type: "QUIZ",
                position: 3,
                durationMinutes: 10,
                quiz: {
                  create: {
                    questions: {
                      create: [
                        { ...c.quiz, position: 0 },
                        {
                          prompt:
                            "What is the most useful way to check your understanding after a lesson?",
                          options: [
                            "Only reread the title",
                            "Work an example and explain your reasoning",
                            "Skip the exercises",
                            "Memorize the page color",
                          ],
                          correct: 1,
                          explanation:
                            "Applying the idea and explaining your reasoning reveals gaps better than passive reading.",
                          position: 1,
                        },
                      ],
                    },
                  },
                },
              },
            ],
          },
        },
      },
    },
  });
}
for (const [title, slugs] of [
  [
    "Full Stack Developer",
    ["web-foundations", "sql-data-foundations", "web-security", "cloud-devops"],
  ],
  ["AI Engineer", ["python-foundations", "sql-data-foundations", "machine-learning-foundations"]],
  ["GATE CS Preparation", ["data-structures", "gate-operating-systems", "sql-data-foundations"]],
] as [string, string[]][]) {
  await db.learningPath.upsert({
    where: { slug: slugify(title) },
    create: {
      slug: slugify(title),
      title,
      description:
        "A recommended sequence of foundation courses. Complete each stage to unlock the next milestone.",
      courses: { create: slugs.map((courseId, position) => ({ courseId, position })) },
    },
    update: {},
  });
}
await db.gateBranch.upsert({
  where: { id: "CS" },
  create: { id: "CS", name: "Computer Science & Information Technology" },
  update: {},
});
for (const [position, [name, ...topics]] of subjects.entries()) {
  const subject = await db.gateSubject.upsert({
    where: { slug: slugify(name) },
    create: { id: slugify(name), slug: slugify(name), name, branchId: "CS", position },
    update: {},
  });
  for (const topic of topics)
    await db.gateTopic.upsert({
      where: { slug: slugify(topic) },
      create: { id: slugify(topic), slug: slugify(topic), name: topic, subjectId: subject.id },
      update: {},
    });
}
for (const [i, q] of practiceQuestions.entries()) {
  const data = {
    id: `practice-${i + 1}`,
    topicId: slugify(q.topic),
    type: q.type as QuestionType,
    text: q.text,
    normalizedHash: questionHash(q.text),
    options: q.options ?? [],
    correctOptions: q.correctOptions ?? [],
    numericAnswer: q.numericAnswer ?? null,
    numericTolerance: q.numericTolerance ?? 0,
    explanation: q.explanation,
    marks: q.marks,
    negativeMarks: q.type === "MCQ" ? q.marks / 3 : 0,
    sourceName: "Codeverse original practice",
    sourceLabel: "PRACTICE",
    status: "VERIFIED" as const,
    reviewerId: contentOnly ? null : "demo-admin",
    reviewedAt: new Date(),
  };
  await db.gateQuestion.upsert({ where: { id: data.id }, create: data, update: {} });
}
for (const [id, title, duration, count] of [
  ["diagnostic", "CS Diagnostic", "20", 9],
  ["mixed-practice", "CS Mixed Practice", "40", 18],
] as const)
  await db.gateTest.upsert({
    where: { id },
    create: {
      id,
      title,
      description:
        "An original practice set, not an official GATE paper or full-length simulation. Review your results to choose the next topic.",
      branchId: "CS",
      durationMinutes: Number(duration),
      published: true,
      questions: {
        create: Array.from({ length: count }, (_, i) => ({
          questionId: `practice-${i + 1}`,
          position: i,
        })),
      },
    },
    update: {},
  });
for (const p of [
  {
    slug: "responsive-portfolio",
    title: "Responsive Portfolio",
    description: "Build an accessible personal portfolio that works on phones and desktops.",
    level: "Beginner",
    technologies: ["HTML", "CSS", "JavaScript"],
    hours: 6,
    milestones: [
      "Create semantic page sections",
      "Build a responsive project grid",
      "Add keyboard-accessible navigation",
      "Test at mobile sizes and publish",
    ],
    rubric: [
      "Semantic structure and descriptive labels",
      "No horizontal overflow at 320px",
      "Visible keyboard focus",
      "Clear README and live demonstration",
    ],
  },
  {
    slug: "task-manager",
    title: "JavaScript Task Manager",
    description: "Turn everyday tasks into an interactive, filterable list with persistent state.",
    level: "Beginner",
    technologies: ["JavaScript", "HTML", "CSS"],
    hours: 8,
    milestones: [
      "Add and remove tasks",
      "Implement completion and filters",
      "Persist state locally",
      "Test empty and invalid input",
    ],
    rubric: [
      "Reliable state updates",
      "Safe text rendering",
      "Accessible form controls",
      "Tests for task operations",
    ],
  },
  {
    slug: "analytics-dashboard",
    title: "Learning Analytics Dashboard",
    description: "Explore a small dataset and communicate the findings with useful charts.",
    level: "Intermediate",
    technologies: ["React", "SQL", "TypeScript"],
    hours: 12,
    milestones: [
      "Define the data model",
      "Calculate real aggregates",
      "Create responsive charts",
      "Explain limitations and verify calculations",
    ],
    rubric: [
      "Correct calculations",
      "Clearly labeled chart axes",
      "Useful empty states",
      "No fabricated metrics",
    ],
  },
])
  await db.project.upsert({ where: { slug: p.slug }, create: p, update: {} });
console.log(
  "Seed ready: 8 courses, 32 lessons, 18 original practice questions, 2 practice tests. No fabricated student performance.",
);
await db.$disconnect();
