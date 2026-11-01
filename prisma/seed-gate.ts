import "dotenv/config";
import { db } from "../server/db";
import { subjects } from "./content";
import { gateDemoQuestions } from "./gate-demo";
import { slugify } from "../lib/utils";
import { questionHash } from "../server/imports";
import { questionSchema } from "../server/validation";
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
  for (const name of topics)
    await db.gateTopic.upsert({
      where: { slug: slugify(name) },
      create: { id: slugify(name), slug: slugify(name), name, subjectId: subject.id },
      update: {},
    });
}
for (const q of gateDemoQuestions) {
  const { topic, id, ...rest } = q;
  const data = questionSchema.parse({ ...rest, topicId: slugify(topic), status: "VERIFIED" });
  await db.gateQuestion.upsert({
    where: { id },
    create: { id, ...data, normalizedHash: questionHash(q.text), reviewedAt: new Date() },
    update: {},
  });
}
const tests = [
  {
    id: "demo-workflow",
    title: "DEMO · Scoring & review lab",
    description:
      "Nine original demo questions exercise MCQ penalties, exact MSQ sets, zero/negative/decimal NAT answers, bookmarks, mistakes and review. Not an official PYQ paper.",
    durationMinutes: 8,
    ids: [
      "demo-cs-001",
      "demo-cs-002",
      "demo-cs-018",
      "demo-cs-012",
      "demo-cs-009",
      "demo-cs-031",
      "demo-cs-032",
      "demo-cs-033",
      "demo-cs-060",
    ],
  },
  {
    id: "demo-full-cs",
    title: "DEMO · CS 65-question mock",
    description:
      "65 original demo questions, 100 marks, 180 minutes. Designed to exercise the complete test interface; subject weights and difficulty are illustrative, not an official paper or calibrated exam prediction.",
    durationMinutes: 180,
    ids: gateDemoQuestions.filter((q, i) => q.type !== "MSQ" || i < 45).map((q) => q.id),
  },
  {
    id: "demo-timer",
    title: "DEMO · One-minute timer check",
    description:
      "Three original demo questions for testing autosave, deadline enforcement and automatic submission in one minute. Not representative of exam performance.",
    durationMinutes: 1,
    ids: ["demo-cs-001", "demo-cs-002", "demo-cs-018"],
  },
];
for (const t of tests) {
  const { ids, ...data } = t;
  await db.gateTest.upsert({
    where: { id: t.id },
    create: {
      ...data,
      type: "DEMO",
      branchId: "CS",
      published: true,
      questions: { create: ids.map((questionId, position) => ({ questionId, position })) },
    },
    update: {
      ...data,
      questions: {
        deleteMany: {},
        create: ids.map((questionId, position) => ({ questionId, position })),
      },
    },
  });
}
console.log(
  "GATE demo seed: 75 original questions across 25 topics, 3 demo tests. Existing content and learner progress preserved.",
);
await db.$disconnect();
