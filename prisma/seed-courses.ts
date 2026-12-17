import "dotenv/config";
import { readFile } from "node:fs/promises";
import { db } from "../server/db";
import { moduleQuality } from "../server/course-quality";
import { flagshipRoadmaps, catalogPlan } from "./curriculum/roadmaps";
import { pythonExercises, javaExercises, pythonQuiz, javaQuiz } from "./curriculum/activities";
import { slugify } from "../lib/utils";
import { seedDsaModule } from "./curriculum/dsa/seed";
import { seedPythonControlFlowModule } from "./curriculum/python/control-flow/seed";

// Additive, versioned batches. Existing lesson bodies, submissions and certificates are never replaced.
try {
  for (const name of Object.keys(catalogPlan))
    await db.category.upsert({
      where: { slug: slugify(name) },
      create: { slug: slugify(name), name },
      update: {},
    });
  const category = await db.category.findUniqueOrThrow({ where: { slug: slugify("Programming") } });
  for (const [slug, title] of [
    ["java-programming", "Java Programming"],
    ["c-programming", "C Programming"],
    ["cpp-programming", "C++ Programming"],
  ]) {
    await db.course.upsert({
      where: { slug },
      update: {},
      create: {
        id: slug,
        slug,
        title,
        subtitle: "A staged journey from language fundamentals to engineering practice.",
        description:
          "The roadmap describes the intended full course. Only reviewed, published modules are available; planned stages do not count as completed teaching material.",
        categoryId: category.id,
        requirements: [
          "No programming experience required for the beginner stage",
          "A local compiler or JDK for hands-on projects",
        ],
        outcomes: [
          "Trace and debug small programs",
          "Implement and test practical solutions",
          "Explain design tradeoffs as later stages become available",
        ],
        skills: [title.replace(" Programming", "")],
        durationMinutes: 0,
        published: false,
      },
    });
  }
  for (const [slug, roadmap] of Object.entries(flagshipRoadmaps))
    await db.course.updateMany({
      where: { slug, curriculumVersion: { lt: 2 } },
      data: { roadmap, curriculumState: "PARTIAL", curriculumVersion: 2 },
    });
  const batches = [
    {
      language: "python",
      courseId: "python-foundations",
      position: 1,
      title: "Variables, Data Types, and Operators",
      files: ["assignment", "numbers", "strings", "collections", "logic"],
      titles: [
        "Values, names and assignment",
        "Numbers, units and arithmetic",
        "Strings and explicit conversion",
        "Collections and shared objects",
        "Conditions, boundaries and debugging",
      ],
      objectives: [
        [
          "Trace names and values through reassignment",
          "Run a local Python script and explain each output",
        ],
        [
          "Choose integer operations for grouping problems",
          "Explain negative floor division and rounding limitations",
        ],
        ["Convert validated text into numeric values", "Distinguish truthiness from parsing text"],
        [
          "Choose lists, tuples, sets and dictionaries appropriately",
          "Detect mutation through aliases",
        ],
        [
          "Combine comparisons safely with boolean operators",
          "Test boundaries and repair a logical error",
        ],
      ],
      resource: "https://docs.python.org/3/tutorial/introduction.html",
      exercises: pythonExercises,
      questions: pythonQuiz,
      project: {
        title: "Workshop booking receipt",
        slug: "python-workshop-receipt",
        requirements: [
          "Read a workshop name, ticket count and available seats",
          "Reject invalid whole-number input without crashing",
          "Accept counts from 1 through available seats",
          "Calculate the bill in integer cents and format a readable receipt",
          "Use a collection to retain at least two example bookings",
        ],
        architecture:
          "Separate input conversion, booking validation and receipt calculation into small functions. Keep input/output at the edges so calculations can be tested independently.",
        milestones: [
          "Trace two receipts by hand and define valid input",
          "Implement validation and integer-cent calculation",
          "Add collection storage and readable output",
          "Test normal, boundary and invalid input; document the results",
        ],
        tests: [
          "One ticket at 125 cents produces 125 cents",
          "Three tickets at 125 cents produces 375 cents",
          "Reject zero, negative and over-capacity counts",
          "Handle empty and nonnumeric input with a useful message",
        ],
        starter:
          "Begin with the valid_booking function exercise. Build the receipt calculation before adding interactive input.",
        mistakes: [
          "Using floating-point prices where whole cents suffice",
          "Trusting input without conversion and validation",
          "Counting opening the project as a submission",
        ],
        stretch: [
          "Add a named discount with a documented rounding policy",
          "Write bookings to a local JSON file after learning file handling",
        ],
      },
    },
    {
      language: "java",
      courseId: "java-programming",
      position: 0,
      title: "Values, Types, and Decisions",
      files: ["values", "arithmetic", "decisions"],
      titles: [
        "Compile a program and model values",
        "Numeric promotion and arithmetic bugs",
        "Conditions and safe String comparisons",
      ],
      objectives: [
        [
          "Compile and run a conventional Java entry point",
          "Distinguish primitive values from String references",
        ],
        [
          "Predict integer division and numeric promotion",
          "Prevent multiplication overflow by choosing operand types",
        ],
        [
          "Write inclusive boundary conditions",
          "Compare String content safely and test null inputs",
        ],
      ],
      resource: "https://dev.java/learn/language-basics/",
      exercises: javaExercises,
      questions: javaQuiz,
      project: {
        title: "Student workshop eligibility checker",
        slug: "java-workshop-checker",
        requirements: [
          "Compile a Main.java program using a local JDK",
          "Implement a method that validates role, count and seat capacity",
          "Compute a long total in integer cents",
          "Print a clear acceptance or rejection reason",
          "Demonstrate separate String objects with equal contents",
        ],
        architecture:
          "Use a conventional Main class with static methods for eligibility and price calculation. Keep the demonstration inputs in main; return values from logic methods so tests can call them.",
        milestones: [
          "Define the method contract and trace sample inputs",
          "Implement role and boundary validation",
          "Calculate totals with safe promotion",
          "Run and document a table of normal and edge cases",
        ],
        tests: [
          "Accept a student requesting one seat",
          "Accept exactly the remaining capacity",
          "Reject null role and a non-student role",
          "Reject zero and capacity plus one",
          "Compute 50000 times 50000 as 2500000000L",
        ],
        starter:
          "Start with the eligible method exercise and the Main.java structure from the first lesson.",
        mistakes: [
          "Using == for String content",
          "Promoting to long only after an int multiplication",
          "Testing only the happy path",
        ],
        stretch: [
          "Add an immutable booking class after studying classes",
          "Replace the demonstration table with unit tests after the testing module",
        ],
      },
    },
  ];
  for (const batch of batches) {
    const moduleId = batch.language + "-values";
    const existing = await db.module.findUnique({ where: { id: moduleId } });
    await db.module.upsert({
      where: { id: moduleId },
      update: {},
      create: {
        id: moduleId,
        courseId: batch.courseId,
        title: batch.title,
        position: batch.position,
        status: "REVIEW",
        stage: "BEGINNER",
        objectives: batch.objectives.flat(),
        prerequisites: ["Comfort using files and a text editor; no previous programming required"],
        completionCriteria:
          "Complete every lesson, pass its required exercises, score at least 75% on the module quiz, and obtain a human review approving the submitted mini-project.",
      },
    });
    for (const [position, file] of batch.files.entries()) {
      const lessonId = moduleId + "-" + file;
      await db.lesson.upsert({
        where: { id: lessonId },
        update: {},
        create: {
          id: lessonId,
          moduleId,
          position,
          title: batch.titles[position],
          objectives: batch.objectives[position],
          content: await readFile(
            new URL("./curriculum/" + batch.language + "/" + file + ".md", import.meta.url),
            "utf8",
          ),
          durationMinutes: 30,
          status: "REVIEW",
          resources: [{ title: "Official language guide", url: batch.resource }],
        },
      });
      for (const [index, exercise] of batch.exercises[position].entries())
        await db.courseExercise.upsert({
          where: { id: lessonId + "-exercise-" + (index + 1) },
          update: {},
          create: {
            id: lessonId + "-exercise-" + (index + 1),
            lessonId,
            position: index,
            title: exercise.title,
            kind: exercise.kind,
            language: batch.language,
            topic: exercise.topic,
            statement: exercise.statement,
            starterCode: exercise.starter ?? "",
            hints: [exercise.hint],
            acceptedAnswers: exercise.review ? [] : [exercise.answer],
            explanation: exercise.explanation,
            referenceSolution: exercise.reference ?? exercise.answer,
            evaluationMode: exercise.review ? "REVIEW" : "EXACT",
            required: !exercise.review,
            examples: [
              {
                input: "Use the exact values in the problem statement.",
                output:
                  "For response checks, submit the requested value or expression. Coding tasks require reviewer feedback.",
              },
            ],
          },
        });
    }
    await db.lesson.upsert({
      where: { id: moduleId + "-quiz" },
      update: {},
      create: {
        id: moduleId + "-quiz",
        moduleId,
        title: "Module assessment",
        position: batch.files.length,
        status: "REVIEW",
        type: "QUIZ",
        durationMinutes: 20,
        content:
          "Apply your understanding without looking up the answers. All questions are equally weighted, with no negative or partial marking. A score of 75% passes. You may retry after reviewing the explanations.",
        objectives: [
          "Apply module concepts independently",
          "Identify topics that need more practice",
        ],
        resources: [{ title: "Official language guide", url: batch.resource }],
        quiz: {
          create: {
            id: moduleId + "-quiz",
            passPercent: 75,
            questions: { create: batch.questions.map((q, position) => ({ ...q, position })) },
          },
        },
      },
    });
    const p = batch.project;
    await db.project.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        id: p.slug,
        slug: p.slug,
        moduleId,
        title: p.title,
        description:
          "Build your own implementation, test its boundaries and submit a repository with evidence. Completion requires a human review.",
        level: "Beginner",
        technologies: [batch.language],
        hours: 3,
        milestones: p.milestones,
        rubric: [
          "Correct results for every specified normal and boundary case",
          "Clear names and separation of input, validation and calculations",
          "Reproducible setup and honest test evidence in the README",
          "Explanation of one bug found and how it was corrected",
        ],
        brief: {
          objectives: batch.objectives.flat(),
          prerequisites: batch.titles,
          requirements: p.requirements,
          architecture: p.architecture,
          stack: [batch.language, "Local text editor", "Local language runtime"],
          starterResources: [p.starter, batch.resource],
          testing: p.tests,
          commonMistakes: p.mistakes,
          completionCriteria: [
            "Submit all milestone evidence and a readable repository",
            "Reviewer checks the rubric and approves; an unchecked submission does not pass",
          ],
          stretchGoals: p.stretch,
        },
      },
    });
    const quality = await moduleQuality(moduleId);
    const projectRecord = await db.project.findUniqueOrThrow({ where: { slug: p.slug } });
    const projectBrief = projectRecord.brief as Record<string, string | string[]>;
    if (!projectBrief.guide)
      await db.project.update({
        where: { id: projectRecord.id },
        data: {
          brief: {
            ...projectBrief,
            guide: await readFile(
              new URL("./curriculum/" + batch.language + "/project-guide.md", import.meta.url),
              "utf8",
            ),
          },
        },
      });
    if (quality.issues.length) throw new Error(moduleId + ": " + quality.issues.join(" "));
    // Only first publication is automated. Later editorial changes require the review UI.
    if (!existing)
      await db.$transaction([
        db.lesson.updateMany({ where: { moduleId }, data: { status: "PUBLISHED" } }),
        db.module.update({ where: { id: moduleId }, data: { status: "PUBLISHED" } }),
      ]);
    const durationMinutes = await db.lesson.aggregate({
      where: { module: { courseId: batch.courseId }, status: "PUBLISHED" },
      _sum: { durationMinutes: true },
    });
    await db.course.update({
      where: { id: batch.courseId },
      data: {
        ...(!existing ? { published: true } : {}),
        durationMinutes: durationMinutes._sum.durationMinutes ?? 0,
      },
    });
    console.log(
      moduleId +
        ": " +
        batch.files.length +
        " substantive lessons, " +
        batch.exercises.flat().length +
        " exercises, " +
        batch.questions.length +
        " quiz questions, 1 project; quality checks passed.",
    );
  }
  const pythonFlow = await seedPythonControlFlowModule();
  console.log(
    `${pythonFlow.moduleId}: ${pythonFlow.created ? "installed" : "already installed; preserved"}; 4 articles, 12 required exercises, 12-question quiz, 1 reviewed project.`,
  );
  const dsa = await seedDsaModule();
  console.log(
    `${dsa.moduleId}: ${dsa.created ? "installed" : "already installed; preserved"}; 4 articles, 8 exercises, 2 quizzes, 1 reviewed project.`,
  );
} finally {
  await db.$disconnect();
}
