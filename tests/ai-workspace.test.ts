import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deflateRawSync } from "node:zlib";
import {
  applyProposal,
  codingInput,
  validateProposal,
  validateStudyOutput,
  splitSource,
  retrieveEvidence,
  type Evidence,
  studyKinds,
  explanationLevels,
  groundedAudioScript,
  cosineSimilarity,
  hybridScore,
} from "../lib/ai-workspace";
import { extractDocument, computeSourceHash } from "../services/documents";
import { cursorRequest, cursorStatus, readCursorStream } from "../services/cursor";
import {
  generateStudy,
  studyProviderStatus,
  notebookLMEnterpriseStatus,
  generateEmbedding,
  generateEmbeddings,
} from "../services/study-provider";
const { geminiGenerate, geminiEmbed } = vi.hoisted(() => ({
  geminiGenerate: vi.fn(),
  geminiEmbed: vi.fn(),
}));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: geminiGenerate, embedContent: geminiEmbed };
  },
}));
beforeEach(() => {
  for (const name of [
    "GEMINI_API_KEY",
    "GEMINI_MODEL",
    "GEMINI_EMBEDDING_MODEL",
    "STUDY_AI_PROVIDER",
    "AI_API_KEY",
    "AI_MODEL",
    "AI_EMBEDDING_MODEL",
  ])
    vi.stubEnv(name, "");
  geminiGenerate.mockReset();
  geminiEmbed.mockReset();
});
const files = { "main.js": "console.log(1);" };
const proposal = {
  explanation: "Use two",
  changes: [{ file: "main.js", before: files["main.js"], after: "console.log(2);" }],
};
const evidence: Evidence[] = [
  {
    id: "0-0",
    sourceId: "source-one",
    title: "Memory notes",
    location: "Lines 1–2",
    text: "Paging divides virtual memory into fixed-size pages.",
  },
];
const output = {
  insufficient: false,
  blocks: [
    {
      text: "Paging uses fixed-size pages.",
      citation: {
        sourceId: "source-one",
        chunkId: "0-0",
        quote: "virtual memory into fixed-size pages",
      },
    },
  ],
  cards: [],
  quiz: [],
};
const chatResponse = {
  insufficient: false,
  introduction: {
    concept: "Paging",
    text: "Paging uses fixed-size pages.",
    citation: output.blocks[0].citation,
  },
  sections: [
    {
      heading: "How paging works",
      style: "numbered",
      items: [{ label: "Divide memory", text: "Virtual memory is divided into fixed-size pages." }],
      citation: output.blocks[0].citation,
    },
  ],
};
const chatOutput = {
  ...output,
  blocks: [
    { text: "**Paging** uses fixed-size pages.", citation: output.blocks[0].citation },
    {
      text: "## How paging works\n1. **Divide memory**: Virtual memory is divided into fixed-size pages.",
      citation: output.blocks[0].citation,
    },
  ],
};
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
it("extracts actual PDF text with page locations in the bounded child process", async () => {
  const contents =
    "BT /F1 12 Tf 50 700 Td (Paging divides virtual memory into fixed-size pages.) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${contents.length} >>\nstream\n${contents}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n `)
    .join("\n")}\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const chunks = await extractDocument("paging.pdf", "application/pdf", Buffer.from(pdf));
  expect(chunks[0].location).toBe("Page 1");
  expect(chunks[0].text).toContain("fixed-size pages");
});
describe("proposal boundaries", () => {
  it("requires explicit accept, supports undo and preserves unrelated edits", () => {
    const p = validateProposal(proposal, files);
    expect(files["main.js"]).toBe("console.log(1);");
    const next = applyProposal({ ...files, "extra.js": "keep" }, p);
    expect(next["main.js"]).toBe("console.log(2);");
    expect(next["extra.js"]).toBe("keep");
    expect(applyProposal(next, p, true)).toEqual({ ...files, "extra.js": "keep" });
  });
  it("rejects stale acceptance and undo instead of overwriting work", () => {
    expect(() => applyProposal({ "main.js": "new edit" }, proposal)).toThrow("file changed");
    expect(() => applyProposal({ "main.js": "new edit" }, proposal, true)).toThrow("file changed");
  });
  it("rejects traversal, unknown files, duplicate changes and forged selection", () => {
    for (const file of ["../secret", "new.js", "__proto__"])
      expect(() =>
        validateProposal({ ...proposal, changes: [{ ...proposal.changes[0], file }] }, files),
      ).toThrow();
    expect(() =>
      validateProposal({ ...proposal, changes: [...proposal.changes, ...proposal.changes] }, files),
    ).toThrow();
    expect(() =>
      codingInput.parse({
        id: crypto.randomUUID(),
        action: "Fix",
        prompt: "Fix it",
        language: "javascript",
        file: "main.js",
        files,
        selection: "secret",
      }),
    ).toThrow();
  });
});
describe("source evidence", () => {
  it("checks source identity, chunk identity and verbatim quotes", () => {
    expect(validateStudyOutput(output, evidence)).toEqual(output);
    for (const citation of [
      { ...output.blocks[0].citation, sourceId: "foreign" },
      { ...output.blocks[0].citation, chunkId: "fake" },
      { ...output.blocks[0].citation, quote: "Invented source quotation" },
    ])
      expect(() =>
        validateStudyOutput({ ...output, blocks: [{ ...output.blocks[0], citation }] }, evidence),
      ).toThrow("Unverifiable");
  });
  it("requires evidence for cards, quizzes and every answer block", () => {
    expect(() =>
      validateStudyOutput({ ...output, blocks: [{ text: "Uncited" }] }, evidence),
    ).toThrow();
    expect(() => validateStudyOutput({ ...output, insufficient: true }, evidence)).toThrow();
    expect(() =>
      validateStudyOutput({ ...output, blocks: [], cards: [{ front: "Q", back: "A" }] }, evidence),
    ).toThrow();
    expect(
      validateStudyOutput({ insufficient: true, blocks: [], cards: [], quiz: [] }, []),
    ).toMatchObject({ insufficient: true });
  });
  it("indexes lines/pages and bounds even long single lines", () => {
    const chunks = splitSource("a".repeat(5000));
    expect(chunks).toHaveLength(3);
    expect(chunks.map((c) => c.text).join("")).toHaveLength(5000);
    expect(splitSource("hello\nworld", 7)[0].location).toBe("Page 7");
    expect(splitSource("hello\nworld")[0].location).toBe("Lines 1–2");
  });
  it("does not manufacture a match and includes multiple sources for overviews", () => {
    expect(retrieveEvidence(evidence, "dinosaurs")).toEqual([]);
    expect(retrieveEvidence(evidence, "paging")).toHaveLength(1);
    const sources = Array.from({ length: 20 }, (_, i) => ({ ...evidence[0], id: String(i) }));
    expect(
      retrieveEvidence([...sources, { ...evidence[0], sourceId: "second" }], "summary", true).some(
        (e) => e.sourceId === "second",
      ),
    ).toBe(true);
  });
  it("computes cosine similarity accurately and guards against invalid inputs", () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBe(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBe(0);
    expect(cosineSimilarity([1, 0], [-1, 0])).toBe(-1);
    expect(cosineSimilarity([3, 4], [3, 4])).toBeCloseTo(1);
    expect(cosineSimilarity([], [1, 0])).toBe(0);
    expect(cosineSimilarity([1, 0], [1, 0, 0])).toBe(0);
    expect(cosineSimilarity(null, [1, 0])).toBe(0);
    expect(cosineSimilarity([0, 0], [0, 0])).toBe(0);
  });
  it("combines lexical and semantic signals in hybridScore and retrieveEvidence", () => {
    // Pure lexical when hasSemantic is false
    expect(hybridScore(2, 0, false)).toBe(2);
    // Hybrid scoring with default alpha (0.65)
    // 0 lexical, 0.8 semantic -> 0.65 * 0.8 + 0.35 * 0 = 0.52
    expect(hybridScore(0, 0.8, true)).toBeCloseTo(0.52);

    const testEvidence: Evidence[] = [
      {
        id: "chunk-1",
        sourceId: "src-1",
        title: "Paging OS",
        location: "Lines 1–10",
        text: "Paging divides virtual address spaces into fixed memory chunks.",
        embedding: [1, 0, 0],
      },
      {
        id: "chunk-2",
        sourceId: "src-2",
        title: "Segmentation",
        location: "Lines 11–20",
        text: "Segmentation splits memory into variable segments.",
        embedding: [0, 1, 0],
      },
      {
        id: "chunk-3",
        sourceId: "src-3",
        title: "Hardware",
        location: "Lines 21–30",
        text: "CPU execution cycles and cache lines.",
        embedding: [0, 0, 1],
      },
    ];

    // Hybrid search: query embedding points strongly to chunk-1 [1, 0, 0] even with conceptual phrasing
    const retrieved = retrieveEvidence(testEvidence, "virtual address", false, [0.99, 0.05, 0]);
    expect(retrieved.length).toBeGreaterThanOrEqual(1);
    expect(retrieved[0].id).toBe("chunk-1");

    // Pure semantic retrieval: question has no exact keyword overlap with chunk-3
    const semanticOnly = retrieveEvidence(testEvidence, "silicon clock speed", false, [0, 0, 1]);
    expect(semanticOnly.some((c) => c.id === "chunk-3")).toBe(true);

    // Fallback when questionEmbedding is null: pure lexical matching
    const lexicalFallback = retrieveEvidence(testEvidence, "segmentation", false, null);
    expect(lexicalFallback[0].id).toBe("chunk-2");
  });
  it("generates embeddings via Gemini and OpenAI-compatible providers with graceful fallback", async () => {
    // Graceful fallback when unconfigured
    const unconfigured = await generateEmbeddings(["test text"]);
    expect(unconfigured).toEqual([null]);

    const singleUnconfigured = await generateEmbedding("test text");
    expect(singleUnconfigured).toBeNull();

    // Gemini provider
    vi.stubEnv("GEMINI_API_KEY", "fixture-key");
    vi.stubEnv("GEMINI_MODEL", "fixture-model");
    geminiEmbed.mockResolvedValue({
      embeddings: [{ values: [0.1, 0.2, 0.3] }],
    });
    const geminiResult = await generateEmbeddings(["memory management"]);
    expect(geminiResult).toEqual([[0.1, 0.2, 0.3]]);
    expect(geminiEmbed).toHaveBeenCalled();
    expect(geminiEmbed.mock.calls[0][0].config.httpOptions.timeout).toBe(10000);
    await generateEmbedding("memory management");
    expect(geminiEmbed.mock.lastCall?.[0].config.httpOptions.timeout).toBe(3000);

    // Gemini error fallback
    geminiEmbed.mockRejectedValue(new Error("Gemini quota exceeded"));
    const geminiErrorResult = await generateEmbeddings(["failed query"]);
    expect(geminiErrorResult).toEqual([null]);

    // OpenAI-compatible provider
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("STUDY_AI_PROVIDER", "openai-compatible");
    vi.stubEnv("AI_API_KEY", "fixture-ai-key");
    vi.stubEnv("AI_MODEL", "fixture-ai-model");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [{ index: 0, embedding: [0.4, 0.5, 0.6] }],
      }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const openaiResult = await generateEmbeddings(["openai test"]);
    expect(openaiResult).toEqual([[0.4, 0.5, 0.6]]);
  });
  it("accepts only supported bounded text formats and rejects binary data", async () => {
    expect(
      await extractDocument(
        "notes.md",
        "text/markdown",
        Buffer.from("# Paging\nMemory pages are fixed-size."),
      ),
    ).toHaveLength(1);
    await expect(
      extractDocument("malware.html", "text/html", Buffer.from("<script>")),
    ).rejects.toThrow("Supported files");
    await expect(
      extractDocument("fake.pdf", "application/pdf", Buffer.from("not a PDF")),
    ).rejects.toThrow("signature");
    await expect(extractDocument("data.txt", "text/plain", Buffer.from([0, 1, 2]))).rejects.toThrow(
      "Binary",
    );
    await expect(
      extractDocument("huge.txt", "text/plain", Buffer.alloc(200001, 65)),
    ).rejects.toThrow("200 KB");
    await expect(
      extractDocument("invalid.txt", "text/plain", Buffer.from([255, 254])),
    ).rejects.toThrow();
  });
});
describe("provider contracts without live paid calls", () => {
  it("does not call Cursor with missing credentials", async () => {
    vi.stubEnv("CURSOR_API_KEY", "");
    const fetch = vi.spyOn(globalThis, "fetch");
    expect(cursorStatus().configured).toBe(false);
    await expect(cursorRequest("/agents")).rejects.toThrow("Not Connected");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("uses the official Cursor endpoint and keeps credentials in server headers", async () => {
    vi.stubEnv("CURSOR_API_KEY", "test-secret");
    vi.stubEnv("CURSOR_CLOUD_ENABLED", "true");
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    await cursorRequest("/agents", "POST", { prompt: { text: "Hello" } });
    expect(fetch.mock.calls[0][0]).toBe("https://api.cursor.com/v1/agents");
    expect(JSON.stringify(cursorStatus())).not.toContain("test-secret");
  });
  it("parses split SSE frames and ignores reasoning/tool data", async () => {
    const text =
      'event: assistant\r\ndata: {"text":"Hello"}\r\n\r\nevent: thinking\ndata: {"text":"private"}\n\nevent: result\ndata: {"status":"FINISHED","text":"done"}\n\n';
    const stream = new ReadableStream({
      start(c) {
        for (const char of text) c.enqueue(new TextEncoder().encode(char));
        c.close();
      },
    });
    const emit = vi.fn();
    expect(await readCursorStream(new Response(stream), emit)).toBe("done");
    expect(emit).toHaveBeenCalledExactlyOnceWith({ type: "text", text: "Hello" });
    await expect(
      readCursorStream(new Response('event: result\ndata: {"status":"ERROR"}\n\n'), emit),
    ).rejects.toThrow();
    await expect(readCursorStream(new Response(""), emit)).rejects.toThrow("no valid result");
  });
  it("fails closed without AI configuration and validates generated study citations", async () => {
    vi.stubEnv("AI_API_KEY", "");
    const fetch = vi.spyOn(globalThis, "fetch");
    await expect(
      generateStudy("chat", "Paging?", "beginner", evidence, new AbortController().signal),
    ).rejects.toThrow("Not Connected");
    expect(fetch).not.toHaveBeenCalled();
    vi.stubEnv("AI_API_KEY", "fixture");
    vi.stubEnv("AI_MODEL", "fixture");
    fetch.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            choices: [
              { message: { content: JSON.stringify(chatResponse) }, finish_reason: "stop" },
            ],
          }),
        ),
    );
    expect(
      await generateStudy("chat", "Paging?", "beginner", evidence, new AbortController().signal),
    ).toEqual(chatOutput);
    fetch.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    ...chatResponse,
                    introduction: {
                      ...chatResponse.introduction,
                      citation: { ...output.blocks[0].citation, sourceId: "fake" },
                    },
                  }),
                },
              },
            ],
          }),
        ),
    );
    await expect(
      generateStudy("chat", "Paging?", "beginner", evidence, new AbortController().signal),
    ).rejects.toThrow("valid source-grounded answer");
  });
  it("supports docx extraction and sha256 content hashing", async () => {
    const xml = "<w:p><w:t>Virtual memory uses demand paging.</w:t></w:p>";
    const name = "word/document.xml";
    const nameBuf = Buffer.from(name, "utf8");
    const xmlBuf = Buffer.from(xml, "utf8");

    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(10, 4);
    header.writeUInt16LE(0, 6);
    header.writeUInt16LE(0, 8); // stored
    header.writeUInt16LE(0, 10);
    header.writeUInt16LE(0, 12);
    header.writeUInt32LE(0, 14);
    header.writeUInt32LE(xmlBuf.length, 18);
    header.writeUInt32LE(xmlBuf.length, 22);
    header.writeUInt16LE(nameBuf.length, 26);
    header.writeUInt16LE(0, 28);

    const docxBuf = Buffer.concat([header, nameBuf, xmlBuf]);
    const chunks = await extractDocument("test.docx", "", docxBuf);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toContain("demand paging");

    const hash = computeSourceHash(Buffer.from("Hello"));
    expect(hash).toHaveLength(64);
  });
  it("provides comprehensive study kinds, explanation modes and accurate provider status", () => {
    expect(studyKinds).toContain("formula-sheet");
    expect(studyKinds).toContain("audio-overview");
    expect(explanationLevels).toContain("exam-prep");

    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubEnv("GEMINI_MODEL", "fixture-gemini");
    const status = studyProviderStatus();
    expect(status.configured).toBe(true);
    expect(status.isGemini).toBe(true);
    expect(status.provider).toContain("Google Gemini");
    expect(status.audio).toContain("Browser read-aloud");
    expect(status.enterprise).toContain("Not Connected");
  });
});

it("does not claim Enterprise is connected merely because credentials exist", () => {
  vi.stubEnv("NOTEBOOKLM_ENTERPRISE_API_KEY", "fixture");
  vi.stubEnv("GCP_PROJECT_ID", "fixture");
  vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS", "fixture.json");
  expect(notebookLMEnterpriseStatus()).toMatchObject({
    configured: false,
    status: "Not Connected",
  });
});
it("selects Gemini consistently when both providers exist and passes cancellation and output limits", async () => {
  vi.stubEnv("GEMINI_API_KEY", "fixture");
  vi.stubEnv("GEMINI_MODEL", "fixture-gemini");
  vi.stubEnv("AI_API_KEY", "fixture-compatible");
  vi.stubEnv("AI_MODEL", "fixture-compatible-model");
  const fetch = vi.spyOn(globalThis, "fetch");
  geminiGenerate.mockResolvedValue({ text: JSON.stringify(chatResponse) });
  const controller = new AbortController();
  expect(await generateStudy("chat", "Paging", "beginner", evidence, controller.signal)).toEqual(
    chatOutput,
  );
  expect(fetch).not.toHaveBeenCalled();
  const request = geminiGenerate.mock.calls[0][0];
  expect(request.model).toBe("fixture-gemini");
  expect(request.config).toMatchObject({ maxOutputTokens: 5000, httpOptions: { timeout: 45000 } });
  controller.abort();
  expect(request.config.abortSignal.aborted).toBe(true);
  vi.stubEnv("STUDY_AI_PROVIDER", "openai-compatible");
  expect(studyProviderStatus()).toMatchObject({
    isGemini: false,
    model: "fixture-compatible-model",
  });
});
it("requires a Gemini model and rejects incomplete output without leaking provider errors", async () => {
  vi.stubEnv("GEMINI_API_KEY", "fixture");
  expect(studyProviderStatus().configured).toBe(false);
  await expect(
    generateStudy("chat", "Paging", "beginner", evidence, new AbortController().signal),
  ).rejects.toThrow("Not Connected");
  expect(geminiGenerate).not.toHaveBeenCalled();
  vi.stubEnv("GEMINI_MODEL", "fixture-gemini");
  geminiGenerate.mockRejectedValue(new Error("sensitive provider payload"));
  await expect(
    generateStudy("chat", "Paging", "beginner", evidence, new AbortController().signal),
  ).rejects.toThrow("Google Gemini provider unavailable.");
  geminiGenerate.mockResolvedValue({
    text: JSON.stringify(output),
    candidates: [{ finishReason: "MAX_TOKENS" }],
  });
  await expect(
    generateStudy("chat", "Paging", "beginner", evidence, new AbortController().signal),
  ).rejects.toThrow("unavailable");
});
it("builds audio from cited blocks and rejects uncited scripts including old saved dialogue", async () => {
  const legacy = {
    ...output,
    audioOverview: { title: "Audio", script: "Invented unsupported claims" },
  };
  expect(groundedAudioScript(legacy)).toBe(output.blocks[0].text);
  expect(() => validateStudyOutput(legacy, evidence)).toThrow("Audio must");
  expect(() =>
    validateStudyOutput(
      { insufficient: true, blocks: [], cards: [], quiz: [], audioOverview: legacy.audioOverview },
      [],
    ),
  ).toThrow("Audio must");
  vi.stubEnv("GEMINI_API_KEY", "fixture");
  vi.stubEnv("GEMINI_MODEL", "fixture-gemini");
  geminiGenerate.mockResolvedValue({ text: JSON.stringify(output) });
  const result = await generateStudy(
    "audio-overview",
    "Paging",
    "beginner",
    evidence,
    new AbortController().signal,
  );
  expect(result.audioOverview?.script).toBe(output.blocks[0].text);
  expect(validateStudyOutput(result, evidence)).toEqual(result);
});
it("rejects DOCX bombs, malformed bounds, XML entities and unsupported compression", async () => {
  function archive(xml: string, method = 8, declaredSize = Buffer.byteLength(xml)) {
    const name = Buffer.from("word/document.xml");
    const payload = method === 8 ? deflateRawSync(Buffer.from(xml)) : Buffer.from(xml);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(method, 8);
    header.writeUInt32LE(payload.length, 18);
    header.writeUInt32LE(declaredSize, 22);
    header.writeUInt16LE(name.length, 26);
    return Buffer.concat([header, name, payload]);
  }
  await expect(
    extractDocument("bomb.docx", "", archive("a".repeat(1000001), 8, 1)),
  ).rejects.toThrow();
  await expect(extractDocument("big.docx", "", archive("a", 8, 1000001))).rejects.toThrow("1 MB");
  await expect(extractDocument("bad.docx", "", archive("<w:t>secret</w:t>", 99))).rejects.toThrow(
    "compression",
  );
  await expect(
    extractDocument(
      "entity.docx",
      "",
      archive('<!DOCTYPE doc [<!ENTITY x "secret">]><w:t>&x;</w:t>'),
    ),
  ).rejects.toThrow("entities");
  const invalid = archive("<w:t>Normal text</w:t>");
  invalid.writeUInt32LE(2000000, 18);
  await expect(extractDocument("bounds.docx", "", invalid)).rejects.toThrow("bounds");
  expect(
    (await extractDocument("valid.docx", "", archive("<w:p><w:t>Hello &amp; world</w:t></w:p>")))[0]
      .text,
  ).toBe("Hello & world");
});
