import { expect, it } from "vitest";
import { formatDocumentAnswer } from "../lib/document-answer";
import { validateStudyOutput } from "../lib/ai-workspace";

const text = `The convolution operation is the core mathematical operation in a Convolutional Neural Network (CNN). It extracts local features such as edges and textures.

What is the Convolution Operation? (Simple Definition)

Convolution slides a small filter across the image to compute a feature map.

Basic Idea

Input image → large matrix

Filter (kernel) → small matrix

Slide the filter across the image

Compute weighted sums at each position

Key Properties

Weight sharing: The same filter is applied across the image.
Local connectivity: Each filter processes a small region.

Common Applications

Image classification: Identifying visual categories.`;
const evidence = [{ id: "chunk", sourceId: "source", title: "Notes", location: "Page 1", text }];

it("formats a document answer as an introduction, numbered steps, bold terms and sections", () => {
  const answer = formatDocumentAnswer("what is convolution operation?", evidence);
  expect(answer.blocks[0].text.startsWith("The **convolution operation** is")).toBe(true);
  expect(answer.blocks.find((block) => block.text.startsWith("## Basic Idea"))?.text).toContain(
    "3. **Slide the filter across** the image",
  );
  expect(answer.blocks.find((block) => block.text.startsWith("## Key Properties"))?.text).toContain(
    "- **Weight sharing**:",
  );
  expect(answer.blocks.some((block) => block.text.startsWith("## Common Applications"))).toBe(true);
  expect(answer.blocks.some((block) => /What is the Convolution Operation/.test(block.text))).toBe(
    false,
  );
  expect(validateStudyOutput(answer, evidence)).toEqual(answer);
});

it("does not add unrelated passages or manufacture sections for missing evidence", () => {
  const unrelated = {
    ...evidence[0],
    id: "other",
    text: "Database tables store rows.\n\nKey Properties\nIndexes speed up database lookups.",
  };
  expect(
    JSON.stringify(formatDocumentAnswer("convolution operation", [...evidence, unrelated])),
  ).not.toContain("Database tables");
  expect(formatDocumentAnswer("convolution", [])).toEqual({
    insufficient: true,
    blocks: [],
    cards: [],
    quiz: [],
  });
  expect(formatDocumentAnswer("unrelatedkeyword", evidence).insufficient).toBe(true);
});
