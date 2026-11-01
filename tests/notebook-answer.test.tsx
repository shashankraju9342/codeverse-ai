// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { AnswerText } from "../features/notebooks/answer-text";

afterEach(cleanup);

it("renders the reference structure with continuous lists and a working inline citation", () => {
  const inspect = vi.fn();
  const { container } = render(
    <AnswerText
      text={
        "A **CNN** learns spatial features.\n\n---\n\n## Core Layers\n1. **Convolution**: Extracts features.\n   Preserves local relationships.\n\n2. **Pooling**: Downsamples features.\n\n---"
      }
      citation={<button onClick={inspect}>1</button>}
    />,
  );
  expect(screen.getByRole("heading", { name: "Core Layers" })).toBeTruthy();
  expect(container.querySelector("strong")?.textContent).toBe("CNN");
  const list = screen.getByRole("list");
  expect(list.tagName).toBe("OL");
  expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  expect(list.textContent).toContain("Preserves local relationships.");
  expect(container.querySelectorAll("hr")).toHaveLength(1);
  fireEvent.click(within(list).getByRole("button", { name: "1" }));
  expect(inspect).toHaveBeenCalledOnce();
});

it("does not invent headings, bullets, or source references from plain text", () => {
  const { container } = render(
    <AnswerText
      text={
        "What is CNN?\n\nA short answer\ncontinues here. [99]\n\n- **Weights**: Shared across inputs. [42]\n- Index with `values[0]`."
      }
    />,
  );
  expect(screen.queryByRole("heading")).toBeNull();
  expect(container.querySelectorAll("p")).toHaveLength(2);
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  expect(container.textContent).not.toContain("[99]");
  expect(container.textContent).not.toContain("[42]");
  expect(container.querySelector("code")?.textContent).toBe("values[0]");
});

it("renders formulas and treats HTML as text", () => {
  const { container } = render(
    <AnswerText text={"Use $f(x)=\\max(0,x)$ for **ReLU**.\n\n<script>alert(1)</script>"} />,
  );
  expect(container.querySelector(".katex")).toBeTruthy();
  expect(container.querySelector("script")).toBeNull();
  expect(container.textContent).toContain("<script>alert(1)</script>");
});
