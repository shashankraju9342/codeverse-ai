import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { db } from "../server/db";
import {
  createNotebook,
  getNotebook,
  deleteNotebook,
  ingestSource,
  removeSource,
  studyNotebook,
  updateNotebook,
  duplicateNotebook,
  renameSource,
  notebookExample,
} from "../server/notebooks";
import { accountExport } from "../server/account-data";
import { cancelCodingRun, startCodingRun } from "../server/coding-assistant";
import { cleanupCodingAgents } from "../server/ai-maintenance";
if (!new URL(process.env.DATABASE_URL!).pathname.startsWith("/codeverse_restore_"))
  throw new Error("Use an isolated restored database for notebook integration tests.");
const users = [randomUUID(), randomUUID()];
beforeAll(async () => {
  for (const id of users)
    await db.user.create({ data: { id, email: `${id}@example.test`, name: "Notebook fixture" } });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});
it("duplicates only completed owned notebooks, renames owned sources and loads private code by reference", async () => {
  const notebook = await createNotebook(users[0], { title: "Original" });
  const source = await ingestSource(
    users[0],
    notebook.id,
    "code.md",
    "text/markdown",
    Buffer.from("Use print to display a value in Python."),
  );
  await expect(duplicateNotebook(users[1], notebook.id)).rejects.toThrow("not found");
  await expect(renameSource(users[1], notebook.id, source.id, "Stolen")).rejects.toThrow(
    "not found",
  );
  const copy = await duplicateNotebook(users[0], notebook.id);
  const detail = await getNotebook(users[0], copy.id);
  expect(detail.sources).toHaveLength(1);
  expect(detail.sources[0].id).not.toBe(source.id);
  expect(detail.sources[0].chunks).toEqual(source.chunks);
  expect(detail.resources).toHaveLength(0);
  await expect(renameSource(users[0], copy.id, source.id, "Wrong notebook")).rejects.toThrow(
    "not found",
  );
  await renameSource(users[0], notebook.id, source.id, "Renamed");
  expect((await getNotebook(users[0], notebook.id)).sources[0].title).toBe("Renamed");
  const resource = await db.studyResource.create({
    data: {
      notebookId: notebook.id,
      kind: "chat",
      question: "Code",
      provider: "Fixture",
      level: "beginner",
      content: {
        insufficient: false,
        cards: [],
        quiz: [],
        blocks: [
          {
            text: "```python\nprint('private example')\n```",
            citation: { sourceId: source.id, chunkId: "0-0", quote: "print to display a value" },
          },
        ],
      },
    },
  });
  expect(await notebookExample(users[0], notebook.id, resource.id, "0", "0")).toMatchObject({
    language: "python",
    code: "print('private example')",
  });
  await expect(notebookExample(users[1], notebook.id, resource.id, "0", "0")).rejects.toThrow(
    "not found",
  );
  await expect(notebookExample(users[0], copy.id, resource.id, "0", "0")).rejects.toThrow(
    "not found",
  );
  await db.studySource.update({ where: { id: source.id }, data: { status: "PROCESSING" } });
  await expect(duplicateNotebook(users[0], notebook.id)).rejects.toThrow("processing");
  await deleteNotebook(users[0], notebook.id);
  await deleteNotebook(users[0], copy.id);
});
it("enforces enrollment on imported lesson content and rechecks access after revocation", async () => {
  const category = await db.category.create({
    data: { name: `Fixture-${randomUUID()}`, slug: randomUUID() },
  });
  const course = await db.course.create({
    data: {
      slug: randomUUID(),
      title: "Notebook fixture course",
      subtitle: "Fixture",
      description: "Fixture",
      categoryId: category.id,
      skills: [],
      outcomes: [],
      requirements: [],
      durationMinutes: 5,
      published: true,
      modules: {
        create: {
          title: "Module",
          position: 1,
          lessons: {
            create: {
              title: "Paging lesson",
              position: 1,
              content: "Paging divides virtual memory into fixed-size pages.",
            },
          },
        },
      },
    },
    include: { modules: { include: { lessons: true } } },
  });
  const lessonId = course.modules[0].lessons[0].id;
  try {
    await expect(
      createNotebook(users[0], { title: "Private", courseId: course.id, lessonId }),
    ).rejects.toThrow("enrollment");
    const enrollment = await db.enrollment.create({
      data: { userId: users[0], courseId: course.id },
    });
    const notebook = await createNotebook(users[0], {
      title: "Enrolled",
      courseId: course.id,
      lessonId,
    });
    expect((await getNotebook(users[0], notebook.id)).sources[0].title).toBe("Paging lesson");
    await db.enrollment.delete({ where: { id: enrollment.id } });
    await expect(getNotebook(users[0], notebook.id)).rejects.toThrow("enrollment");
    await deleteNotebook(users[0], notebook.id);
  } finally {
    await db.course.delete({ where: { id: course.id } });
    await db.category.delete({ where: { id: category.id } });
  }
});
it("enforces source, notebook and daily AI quotas", async () => {
  const n = await createNotebook(users[0], { title: "Source quota" });
  await db.studySource.createMany({
    data: Array.from({ length: 20 }, (_, i) => ({
      notebookId: n.id,
      title: `Source ${i}`,
      kind: "text",
      status: "READY",
    })),
  });
  await expect(
    ingestSource(users[0], n.id, "notes.txt", "text/plain", Buffer.from("Quota")),
  ).rejects.toThrow("limit");
  await deleteNotebook(users[0], n.id);
  const existing = await db.studyNotebook.count({ where: { userId: users[1] } });
  await db.studyNotebook.createMany({
    data: Array.from({ length: 30 - existing }, (_, i) => ({
      userId: users[1],
      title: `Quota ${i}`,
    })),
  });
  await expect(createNotebook(users[1], { title: "Overflow" })).rejects.toThrow("limit");
  const { aiBudget } = await import("../server/ai-http");
  for (let i = 0; i < 30; i++) await aiBudget(users[1], "test-quota");
  await expect(aiBudget(users[1], "test-quota")).rejects.toThrow("Daily AI");
  await db.studyNotebook.deleteMany({ where: { userId: users[1] } });
});
it("cancels a request during cloud creation and never emits or saves a proposal", async () => {
  vi.stubEnv("CURSOR_API_KEY", "fixture");
  vi.stubEnv("CURSOR_CLOUD_ENABLED", "true");
  const id = randomUUID();
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
    if (String(url).endsWith("/agents")) {
      await cancelCodingRun(users[0], id);
      return new Response(
        JSON.stringify({ agent: { id: "bc-cancel" }, run: { id: "run-cancel" } }),
      );
    }
    return new Response("{}");
  });
  const response = await startCodingRun(
    users[0],
    {
      id,
      action: "Fix",
      prompt: "Fix",
      language: "javascript",
      file: "main.js",
      files: { "main.js": "old" },
    },
    new AbortController().signal,
  );
  expect(await response.text()).not.toContain('"type":"result"');
  const saved = await db.codingAssistantRun.findUniqueOrThrow({ where: { id } });
  expect(saved.status).toBe("CANCELLED");
  expect(saved.result).toBeNull();
  expect(saved.agentId).toBeNull();
  expect(fetch.mock.calls.some(([url]) => String(url).endsWith("/cancel"))).toBe(true);
});
it("recovers known remote runs after a worker interruption, including terminal cancellation conflicts", async () => {
  vi.stubEnv("CURSOR_API_KEY", "fixture");
  vi.stubEnv("CURSOR_CLOUD_ENABLED", "true");
  const run = await db.codingAssistantRun.create({
    data: {
      id: randomUUID(),
      userId: users[0],
      prompt: "Interrupted",
      agentId: "bc-stale",
      remoteRunId: "run-stale",
      status: "ERROR",
      updatedAt: new Date(Date.now() - 240000),
    },
  });
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    if (String(url).endsWith("/cancel")) return new Response("{}", { status: 409 });
    if (init?.method === "DELETE") return new Response("{}");
    return new Response(JSON.stringify({ status: "ERROR" }));
  });
  expect(await cleanupCodingAgents()).toMatchObject({ processed: 1, failed: 0 });
  expect(
    (await db.codingAssistantRun.findUniqueOrThrow({ where: { id: run.id } })).agentId,
  ).toBeNull();
  expect(fetch.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(true);
});
it("persists notebooks, sources and real retrieval while denying foreign access", async () => {
  const notebook = await createNotebook(users[0], { title: "Memory", folder: "GATE" });
  await expect(getNotebook(users[1], notebook.id)).rejects.toThrow("not found");
  await expect(
    updateNotebook(users[1], notebook.id, { title: "Stolen", folder: "" }),
  ).rejects.toThrow();
  await expect(
    ingestSource(users[1], notebook.id, "notes.txt", "text/plain", Buffer.from("secret")),
  ).rejects.toThrow();
  const source = await ingestSource(
    users[0],
    notebook.id,
    "notes.md",
    "text/markdown",
    Buffer.from("Paging divides virtual memory into fixed-size pages."),
  );
  expect(source.status).toBe("READY");
  const result = await studyNotebook(
    users[0],
    notebook.id,
    { kind: "search", level: "beginner", question: "paging", sourceIds: [source.id] },
    new AbortController().signal,
  );
  expect(result).toHaveProperty("evidence");
  expect(JSON.stringify(result)).toContain("fixed-size");
  await expect(
    studyNotebook(
      users[1],
      notebook.id,
      { kind: "search", level: "beginner", question: "paging", sourceIds: [source.id] },
      new AbortController().signal,
    ),
  ).rejects.toThrow();
  const other = await createNotebook(users[1], { title: "Foreign" });
  await expect(
    studyNotebook(
      users[1],
      other.id,
      { kind: "search", level: "beginner", question: "paging", sourceIds: [source.id] },
      new AbortController().signal,
    ),
  ).rejects.toThrow("unavailable");
  await updateNotebook(users[0], notebook.id, { title: "Memory revision", folder: "CS" });
  expect((await getNotebook(users[0], notebook.id)).title).toBe("Memory revision");
  await expect(
    createNotebook(users[0], { title: "Private course", courseId: "not-enrolled" }),
  ).rejects.toThrow("enrollment");
});
it("records processing errors, exports private data and deletes derived quotations with sources", async () => {
  const n = await createNotebook(users[0], { title: "Private notebook" });
  const invalid = await ingestSource(
    users[0],
    n.id,
    "fake.pdf",
    "application/pdf",
    Buffer.from("bad"),
  );
  expect(invalid.status).toBe("ERROR");
  expect(invalid.chunks).toEqual([]);
  const s = await ingestSource(
    users[0],
    n.id,
    "notes.txt",
    "text/plain",
    Buffer.from("A unique private study source."),
  );
  await db.studyResource.create({
    data: {
      notebookId: n.id,
      kind: "summary",
      question: "Notes",
      level: "beginner",
      provider: "test fixture",
      content: { quote: "A unique private study source." },
    },
  });
  let own = "",
    foreign = "";
  for await (const p of accountExport(users[0])) own += p;
  for await (const p of accountExport(users[1])) foreign += p;
  expect(own).toContain("A unique private study source.");
  expect(foreign).not.toContain("A unique private study source.");
  await removeSource(users[0], n.id, s.id);
  expect(await db.studyResource.count({ where: { notebookId: n.id } })).toBe(0);
  await deleteNotebook(users[0], n.id);
  expect(await db.studySource.count({ where: { notebookId: n.id } })).toBe(0);
});
it("saves generated resources only after validating selected evidence", async () => {
  const n = await createNotebook(users[0], { title: "Grounded" });
  const s = await ingestSource(
    users[0],
    n.id,
    "notes.txt",
    "text/plain",
    Buffer.from("Paging divides virtual memory into fixed-size pages."),
  );
  vi.stubEnv("AI_API_KEY", "test");
  vi.stubEnv("AI_MODEL", "fixture-model");
  vi.stubEnv("STUDY_AI_PROVIDER", "openai-compatible");
  const citation = {
    sourceId: s.id,
    chunkId: "0-0",
    quote: "virtual memory into fixed-size pages",
  };
  const content = {
    insufficient: false,
    introduction: {
      concept: "Paging",
      text: "Paging uses fixed-size pages.",
      citation,
    },
    sections: [
      {
        heading: "Memory layout",
        style: "bullets",
        items: [{ label: "Pages", text: "Virtual memory is divided into fixed-size pages." }],
        citation,
      },
    ],
  };
  const mock = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(
      async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
        ),
    );
  const request = { kind: "chat", level: "beginner", question: "paging", sourceIds: [s.id] };
  expect(await studyNotebook(users[0], n.id, request, new AbortController().signal)).toHaveProperty(
    "id",
  );
  mock.mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  ...content,
                  introduction: {
                    ...content.introduction,
                    citation: { ...citation, sourceId: "foreign" },
                  },
                }),
              },
            },
          ],
        }),
      ),
  );
  await expect(
    studyNotebook(users[0], n.id, request, new AbortController().signal),
  ).rejects.toMatchObject({ status: 502 });
  expect(await db.studyResource.count({ where: { notebookId: n.id } })).toBe(1);
});
it("runs the real Cursor adapter against a fixture transport, persists proposals and cleans the remote VM", async () => {
  vi.stubEnv("CURSOR_API_KEY", "fixture");
  vi.stubEnv("CURSOR_CLOUD_ENABLED", "true");
  const proposal = {
    explanation: "Fixture proposal",
    changes: [{ file: "main.js", before: "old", after: "new" }],
  };
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (url) =>
      String(url).endsWith("/stream")
        ? new Response(
            `event: result\ndata: ${JSON.stringify({ status: "FINISHED", text: JSON.stringify(proposal) })}\n\n`,
          )
        : new Response(JSON.stringify({ agent: { id: "bc-fixture" }, run: { id: "run-fixture" } })),
    );
  const id = randomUUID();
  const response = await startCodingRun(
    users[0],
    {
      id,
      action: "Fix",
      prompt: "Fix this",
      language: "javascript",
      file: "main.js",
      files: { "main.js": "old" },
    },
    new AbortController().signal,
  );
  expect(await response.text()).toContain('"type":"result"');
  expect((await db.codingAssistantRun.findUniqueOrThrow({ where: { id } })).result).toEqual(
    proposal,
  );
  const launch = JSON.parse(String(fetch.mock.calls[0][1]?.body));
  expect(launch.repos).toBeUndefined();
  expect(launch.env).toBeUndefined();
  expect(launch.autoCreatePR).toBe(false);
  expect(fetch.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(true);
  await expect(cancelCodingRun(users[1], id)).rejects.toThrow("not found");
});
