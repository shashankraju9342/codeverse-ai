import { type ReactNode } from "react";
import { MathText } from "@/components/math-text";
import styles from "./answer-text.module.css";

function inline(text: string): ReactNode {
  // Numeric references in older answers were provider-generated and cannot be
  // trusted. The caller supplies a button for the validated block citation.
  return text
    .split(/(`[^`]+`|\$\$[^$]+\$\$|\$[^$\n]+\$|\*\*[^*]+\*\*|\*[^*]+\*|\[\d+\])/g)
    .map((part, index) => {
      if (/^\[\d+\]$/.test(part)) return null;
      if (part.startsWith("`")) {
        return (
          <code key={index} className="rounded bg-[var(--panel2)] px-1 font-mono text-[0.9em]">
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith("$")) return <MathText key={index} text={part} />;
      if (part.startsWith("**"))
        return (
          <strong key={index} className="font-semibold">
            {inline(part.slice(2, -2))}
          </strong>
        );
      if (part.startsWith("*")) return <em key={index}>{inline(part.slice(1, -1))}</em>;
      return part;
    });
}

export function AnswerText({ text, citation }: { text: string; citation?: ReactNode }) {
  const lines = text.trim().split(/\r?\n/);
  const elements: ReactNode[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; start: number; items: string[] } | null = null;
  // Attach the verified reference to the final prose/list item, as in the
  // reference layout, rather than a separate source footer.
  const content = (value: string, last: boolean) => (
    <>
      {inline(value)}
      {last && citation ? <> {citation}</> : null}
    </>
  );
  const flushParagraph = (last = false) => {
    if (!paragraph.length) return;
    elements.push(
      <p key={`p-${elements.length}`} className="my-2">
        {content(paragraph.join(" "), last)}
      </p>,
    );
    paragraph = [];
  };
  const flushList = (last = false) => {
    if (!list) return;
    const items = list.items.map((item, index) => (
      <li key={index} className="pl-1.5">
        {content(item, last && index === list!.items.length - 1)}
      </li>
    ));
    elements.push(
      list.ordered ? (
        <ol
          key={`l-${elements.length}`}
          start={list.start}
          className="my-2 list-decimal space-y-2 pl-6"
        >
          {items}
        </ol>
      ) : (
        <ul key={`l-${elements.length}`} className="my-2 list-[circle] space-y-2 pl-6">
          {items}
        </ul>
      ),
    );
    list = null;
  };

  // Section boundaries are rendered by the answer container. Ignore edge
  // rules from older saved responses to avoid doubled dividers.
  while (lines.length && /^\s*([-*_])\1{2,}\s*$/.test(lines[0])) lines.shift();
  while (lines.length && (!lines.at(-1)!.trim() || /^\s*([-*_])\1{2,}\s*$/.test(lines.at(-1)!)))
    lines.pop();
  lines.forEach((raw, index) => {
    const line = raw.trim();
    const last = index === lines.length - 1;
    if (!line) {
      flushParagraph();
      // Blank lines between Markdown list items do not restart numbering.
      return;
    }
    const heading = line.match(/^#{1,6}\s+(.+)$/);
    const rule = /^([-*_])\1{2,}$/.test(line);
    if (heading || rule) {
      flushParagraph();
      flushList();
      elements.push(
        heading ? (
          <h3 key={`h-${index}`} className="mb-2 mt-5 text-[15px] font-medium leading-6 first:mt-0">
            {content(heading[1], last)}
          </h3>
        ) : (
          <hr key={`hr-${index}`} className="my-4 border-[var(--line)]" />
        ),
      );
      return;
    }
    const bullet = line.match(/^[-*+•]\s+(.+)$/);
    const numbered = line.match(/^(\d+)[.)]\s+(.+)$/);
    if (bullet || numbered) {
      flushParagraph();
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flushList();
      list ??= { ordered, start: numbered ? Number(numbered[1]) : 1, items: [] };
      list.items.push(bullet ? bullet[1] : numbered![2]);
    } else if (list && /^\s{2,}\S/.test(raw)) {
      list.items[list.items.length - 1] += ` ${line}`;
    } else {
      flushList();
      paragraph.push(line);
    }
    if (last) {
      flushParagraph(true);
      flushList(true);
    }
  });
  return (
    <div className={styles.content}>
      {elements}
    </div>
  );
}
