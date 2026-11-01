import { CodeSample } from "./code-sample";
export function Prose({ content }: { content: string }) {
  return (
    <div className="prose">
      {content.split(/(?:```|~~~)[\w]*\n([\s\S]*?)(?:```|~~~)/g).map((part, i) =>
        i % 2 ? (
          <CodeSample key={i} code={part.trim()} />
        ) : (
          part
            .split("\n\n")
            .filter(Boolean)
            .map((p, j) =>
              p.startsWith("## ") ? (
                <h2 key={`${i}-${j}`}>{p.slice(3)}</h2>
              ) : p.startsWith("### ") ? (
                <h3 key={`${i}-${j}`}>{p.slice(4)}</h3>
              ) : (
                <p key={`${i}-${j}`}>{p}</p>
              ),
            )
        ),
      )}
    </div>
  );
}
