import { afterEach, expect, it, vi } from "vitest";
import { isSourceOverviewRequest } from "../lib/study-intent";
import { retrieveEvidence, selectOverviewEvidence } from "../lib/ai-workspace";
import { parseStudyAnswer } from "../lib/study-answer";
import { generateStudy } from "../services/study-provider";

const { generate } = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: generate };
  },
}));
const topics = ["Convolution", "Pooling", "Padding", "Stride", "Dilation", "Depthwise convolution"];
const evidence = topics.map((topic, index) => ({
  id: `chunk-${index}`,
  sourceId: index < 3 ? "document-a" : "document-b",
  title: "Study notes",
  location: `Page ${index + 1}`,
  text: `${topic} is a distinct topic explained in these study notes.`,
}));
const citation = (index: number) => ({
  sourceId: evidence[index].sourceId,
  chunkId: evidence[index].id,
  quote: evidence[index].text,
});
const response = {
  insufficient: false,
  introduction: {
    concept: "Key ideas",
    text: "Key ideas cover several concepts across the study notes.",
    citation: citation(0),
  },
  sections: topics.map((topic, index) => ({
    heading: topic,
    style: "bullets",
    items: [{ label: topic, text: evidence[index].text }],
    citation: citation(index),
  })),
};
afterEach(() => {
  vi.unstubAllEnvs();
  generate.mockReset();
});

it.each([
  "Summarize the key ideas from my sources",
  "Give an overview of my documents",
  "What are the main concepts in the notes?",
  "summarize",
  "key ideas",
])("recognizes broad request: %s", (question) => {
  expect(isSourceOverviewRequest(question)).toBe(true);
});
it.each([
  "What is convolution?",
  "Summarize convolution operations",
  "Explain pooling step by step",
])("preserves focused questions: %s", (question) => {
  expect(isSourceOverviewRequest(question)).toBe(false);
});

it("includes all 12 passages of a short document even without keyword matches", () => {
  const passages = Array.from({ length: 12 }, (_, index) => ({
    ...evidence[0],
    id: `p-${index}`,
    text: `Topic number ${index}`,
  }));
  const result = retrieveEvidence(passages, "Summarize the key ideas from my sources", true);
  expect(result.map((passage) => passage.id)).toEqual(passages.map((passage) => passage.id));
});

it("samples the beginning and end of long documents and gives other documents coverage", () => {
  const long = Array.from({ length: 60 }, (_, index) => ({ ...evidence[0], id: `p-${index}` }));
  const result = selectOverviewEvidence([...long, evidence[4], evidence[5]]);
  expect(result).toHaveLength(24);
  expect(new Set(result.map((passage) => `${passage.sourceId}-${passage.id}`)).size).toBe(24);
  expect(result).toContain(long[0]);
  expect(result).toContain(long.at(-1));
  expect(result).toContain(evidence[4]);
  expect(result).toContain(evidence[5]);
});

it("renders more than five distinct cited key ideas and rejects a one-idea summary", () => {
  const result = parseStudyAnswer(response, evidence, true);
  expect(result.blocks).toHaveLength(7);
  expect(result.blocks.slice(1).map((block) => block.text.split("\n")[0])).toEqual(
    topics.map((topic) => `## ${topic}`),
  );
  expect(() =>
    parseStudyAnswer({ ...response, sections: response.sections.slice(0, 1) }, evidence, true),
  ).toThrow("multiple key ideas");
});

it("uses the overview instructions and schema for the existing chat shortcut", async () => {
  vi.stubEnv("STUDY_AI_PROVIDER", "gemini");
  vi.stubEnv("GEMINI_API_KEY", "fixture");
  vi.stubEnv("GEMINI_MODEL", "fixture");
  generate.mockResolvedValue({ text: JSON.stringify(response) });
  const result = await generateStudy(
    "chat",
    "Summarize the key ideas from my sources",
    "advanced",
    evidence,
    new AbortController().signal,
  );
  expect(result.blocks).toHaveLength(7);
  const config = generate.mock.calls[0][0].config;
  expect(config.systemInstruction).toContain("SOURCE-WIDE KEY IDEAS SUMMARY");
  expect(config.systemInstruction).not.toContain("Then provide these focused sections");
  expect(config.responseJsonSchema.properties.sections.maxItems).toBe(10);
});
