// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NotebookWorkspace } from "../features/notebooks/notebook-workspace";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
const citation = { sourceId: "source", chunkId: "chunk", quote: "CNNs use shared local filters." };
const resource = {
  id: "answer",
  kind: "chat",
  question: "What is CNN?",
  level: "beginner",
  provider: "Fixture",
  content: {
    insufficient: false,
    cards: [],
    quiz: [],
    blocks: [
      { text: "**CNNs** use shared local filters.", citation },
      { text: "## Core layers\n1. **Convolution**: Detects local features.", citation },
    ],
  },
};
const source = {
  id: "source",
  title: "CNN notes",
  kind: "text",
  provenance: "",
  status: "READY",
  error: null,
  chunks: [{ id: "chunk", text: citation.quote, location: "Page 1" }],
};

function setup(configured = true, matches = true, fail = false) {
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    if (url === "/api/notebooks")
      return new Response(
        JSON.stringify({ notebooks: [], integration: { configured, model: "fixture" } }),
      );
    if (url === "/api/notebooks/notebook")
      return new Response(
        JSON.stringify({
          id: "notebook",
          title: "Test notebook",
          folder: "",
          sources: [source],
          resources: [],
        }),
      );
    if (String(url).endsWith("/study")) {
      const body = JSON.parse(String(init?.body));
      if (fail)
        return new Response(JSON.stringify({ error: "Search temporarily unavailable." }), {
          status: 503,
        });
      return new Response(
        JSON.stringify(
          body.kind === "search"
            ? {
                evidence: matches
                  ? [{ ...source.chunks[0], sourceId: source.id, title: source.title }]
                  : [],
              }
            : resource,
        ),
      );
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  render(<NotebookWorkspace notebookId="notebook" />);
  return fetch;
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("routes Enter and the submit button to the selected mode and preserves both results", async () => {
  const fetch = setup();
  const input = await screen.findByRole("textbox", { name: "Question or topic" });
  expect((screen.getByRole("radio", { name: "AI Answer" }) as HTMLInputElement).checked).toBe(true);
  fireEvent.change(input, { target: { value: "What is CNN?" } });
  fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
  expect(fetch.mock.calls.filter(([url]) => String(url).endsWith("/study"))).toHaveLength(0);
  fireEvent.keyDown(input, { key: "Enter" });
  const article = await screen.findByRole("article");
  expect(within(article).getByRole("heading", { name: "Core layers" })).toBeTruthy();

  fireEvent.click(screen.getByRole("radio", { name: "Search Uploaded Documents" }));
  expect(screen.queryByRole("article")).toBeNull();
  fireEvent.change(input, { target: { value: "filters" } });
  fireEvent.click(screen.getByRole("button", { name: "Search Documents" }));
  const results = await screen.findByRole("region", { name: "Document search results" });
  await waitFor(() => expect(results.textContent).toContain("CNNs use shared local filters."));
  expect(results.textContent).toContain("CNN notes · Page 1");
  expect(within(results).queryByText("View full passage")).toBeNull();
  fireEvent.click(within(results).getByRole("button", { name: "View source 1: CNN notes" }));
  expect(await screen.findByText("Source Chunks & Extracted Text Passages")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Close/ }));

  fireEvent.click(screen.getByRole("radio", { name: "AI Answer" }));
  expect(screen.getByRole("article").textContent).toContain("What is CNN?");
  expect(screen.queryByRole("region", { name: "Document search results" })).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Search Uploaded Documents" }));
  expect(screen.getByRole("region", { name: "Document search results" }).textContent).toContain(
    "filters",
  );
  fireEvent.keyDown(input, { key: "Enter" });
  await waitFor(() =>
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith("/study"))).toHaveLength(3),
  );
  expect(
    fetch.mock.calls
      .filter(([url]) => String(url).endsWith("/study"))
      .map(([, init]) => JSON.parse(String(init?.body)).kind),
  ).toEqual(["chat", "search", "search"]);
});

it("allows document search without an AI connection and shows an empty result", async () => {
  const fetch = setup(false, false);
  const input = await screen.findByRole("textbox", { name: "Question or topic" });
  fireEvent.change(input, { target: { value: "unknown topic" } });
  expect(screen.getByRole("button", { name: "Ask AI Assistant" }).hasAttribute("disabled")).toBe(
    true,
  );
  fireEvent.click(screen.getByRole("radio", { name: "Search Uploaded Documents" }));
  expect(screen.getByRole("button", { name: "Search Documents" }).hasAttribute("disabled")).toBe(
    false,
  );
  fireEvent.keyDown(input, { key: "Enter" });
  await screen.findByText(/No matching passages found/);
  expect(fetch.mock.calls.filter(([url]) => String(url).endsWith("/study"))).toHaveLength(1);
});

it("restores controls after a failed document search", async () => {
  setup(true, true, true);
  const input = await screen.findByRole("textbox", { name: "Question or topic" });
  fireEvent.click(screen.getByRole("radio", { name: "Search Uploaded Documents" }));
  fireEvent.change(input, { target: { value: "filters" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Search temporarily unavailable.",
  );
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Search Documents" }).hasAttribute("disabled")).toBe(
      false,
    ),
  );
  expect(screen.queryByText("Searching uploaded documents…")).toBeNull();
});

it("keeps suggested questions in document search mode when AI is disconnected", async () => {
  const fetch = setup(false);
  await screen.findByRole("textbox", { name: "Question or topic" });
  fireEvent.click(screen.getByRole("radio", { name: "Search Uploaded Documents" }));
  fireEvent.click(screen.getByRole("button", { name: "Summarize the key ideas from my sources" }));
  await waitFor(() =>
    expect(screen.getByRole("region", { name: "Document search results" }).textContent).toContain(
      "CNNs use shared local filters.",
    ),
  );
  const request = fetch.mock.calls.find(([url]) => String(url).endsWith("/study"))!;
  expect(JSON.parse(String(request[1]?.body)).kind).toBe("search");
});
