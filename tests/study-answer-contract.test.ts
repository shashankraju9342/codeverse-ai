import { afterEach, expect, it, vi } from "vitest";
import { parseStudyAnswer } from "../lib/study-answer";
import { generateStudy } from "../services/study-provider";

const { generate } = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: generate };
  },
}));
const evidence = [
  {
    sourceId: "source",
    id: "chunk",
    title: "Notes",
    location: "Page 1",
    text: "CNNs process image grids with shared local filters. Pooling downsamples features for image classification.",
  },
];
const citation = { sourceId: "source", chunkId: "chunk", quote: evidence[0].text };
const response = {
  insufficient: false,
  introduction: { concept: "CNNs", text: "CNNs process image grids.", citation },
  sections: [
    {
      heading: "Why CNNs are needed",
      style: "bullets",
      items: [{ label: "Local features", text: "Filters process local image regions." }],
      citation,
    },
    {
      heading: "Core layers",
      style: "numbered",
      items: [{ label: "Pooling", text: "Downsamples features." }],
      citation,
    },
  ],
};
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  generate.mockReset();
});

it.each(["gemini", "openai-compatible"])(
  "omits retrieval vectors from %s generation requests",
  async (provider) => {
    vi.stubEnv("STUDY_AI_PROVIDER", provider);
    vi.stubEnv("GEMINI_API_KEY", "fixture");
    vi.stubEnv("GEMINI_MODEL", "fixture");
    vi.stubEnv("AI_API_KEY", "fixture");
    vi.stubEnv("AI_MODEL", "fixture");
    generate.mockResolvedValue({ text: JSON.stringify(response) });
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(response) }, finish_reason: "stop" }],
        }),
      ),
    );
    const embedded = evidence.map((chunk) => ({
      ...chunk,
      embedding: Array.from({ length: 3072 }, (_, index) => index / 3072),
    }));
    await generateStudy("chat", "What is CNN?", "beginner", embedded, new AbortController().signal);
    const payload =
      provider === "gemini"
        ? generate.mock.calls[0][0].contents
        : JSON.parse(String(fetch.mock.calls[0][1]?.body)).messages[1].content;
    expect(JSON.parse(payload).excerpts).toEqual(evidence);
    expect(payload.length).toBeLessThan(
      JSON.stringify({ question: "What is CNN?", excerpts: embedded }).length / 10,
    );
  },
);

it("shares the timeout across attempts instead of starting a second full wait", async () => {
  vi.stubEnv("STUDY_AI_PROVIDER", "gemini");
  vi.stubEnv("GEMINI_API_KEY", "fixture");
  vi.stubEnv("GEMINI_MODEL", "fixture");
  const deadline = new AbortController();
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
  generate.mockImplementationOnce(() => {
    deadline.abort();
    throw new Error("Timed out");
  });
  await expect(
    generateStudy("chat", "CNN?", "beginner", evidence, new AbortController().signal),
  ).rejects.toThrow("took too long");
  expect(generate).toHaveBeenCalledTimes(1);
});

it("constructs the same layout from structured content and rejects plain answer dumps", () => {
  const answer = parseStudyAnswer(response, evidence);
  expect(answer.blocks.map((block) => block.text)).toEqual([
    "**CNNs** process image grids.",
    "## Why CNNs are needed\n- **Local features**: Filters process local image regions.",
    "## Core layers\n1. **Pooling**: Downsamples features.",
  ]);
  expect(() =>
    parseStudyAnswer(
      { insufficient: false, blocks: [{ text: evidence[0].text, citation }] },
      evidence,
    ),
  ).toThrow();
  expect(() => parseStudyAnswer({ ...response, sections: [] }, evidence)).toThrow(
    "Missing structured",
  );
  expect(() =>
    parseStudyAnswer(
      {
        ...response,
        introduction: {
          ...response.introduction,
          citation: { ...citation, quote: "An invented quote" },
        },
      },
      evidence,
    ),
  ).toThrow("Unverifiable");
});

it("keeps insufficient evidence explicit without manufacturing an answer", () => {
  expect(
    parseStudyAnswer({ insufficient: true, introduction: null, sections: [] }, evidence),
  ).toEqual({ insufficient: true, blocks: [], cards: [], quiz: [] });
  expect(() => parseStudyAnswer({ ...response, insufficient: true }, evidence)).toThrow(
    "Conflicting",
  );
});

it("normalizes model-supplied bold markup before emphasizing the opening concept", () => {
  const result = parseStudyAnswer(
    {
      ...response,
      introduction: { ...response.introduction, text: "The **CNNs** process image grids." },
    },
    evidence,
  );
  expect(result.blocks[0].text).toBe("The **CNNs** process image grids.");
});

it("preserves source-supported code line breaks within a structured section", () => {
  const answer = parseStudyAnswer(
    {
      ...response,
      sections: [
        {
          ...response.sections[1],
          code: { language: "python", text: "for value in values:\n    print(value)" },
        },
      ],
    },
    evidence,
  );
  expect(answer.blocks[1].text).toContain("```python\nfor value in values:\n    print(value)\n```");
});

it.each(["beginner", "intermediate", "advanced", "exam-prep"])(
  "enforces the structure for %s and retries malformed output once",
  async (level) => {
    vi.stubEnv("GEMINI_API_KEY", "fixture");
    vi.stubEnv("GEMINI_MODEL", "fixture");
    vi.stubEnv("STUDY_AI_PROVIDER", "gemini");
    generate
      .mockResolvedValueOnce({
        text: JSON.stringify({ blocks: [{ text: "A plain wall of text" }] }),
      })
      .mockResolvedValueOnce({ text: JSON.stringify(response) });
    const result = await generateStudy(
      "chat",
      "What is CNN?",
      level,
      evidence,
      new AbortController().signal,
    );
    expect(result.blocks[1].text).toContain("## Why CNNs are needed\n- **Local features**");
    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[0][0].config.responseJsonSchema).toHaveProperty(
      "properties.sections",
    );
  },
);

it("does not retry after cancellation", async () => {
  vi.stubEnv("GEMINI_API_KEY", "fixture");
  vi.stubEnv("GEMINI_MODEL", "fixture");
  vi.stubEnv("STUDY_AI_PROVIDER", "gemini");
  const controller = new AbortController();
  generate.mockImplementationOnce(() => {
    controller.abort();
    throw new DOMException("Cancelled", "AbortError");
  });
  await expect(
    generateStudy("chat", "CNN?", "beginner", evidence, controller.signal),
  ).rejects.toThrow();
  expect(generate).toHaveBeenCalledTimes(1);
});
