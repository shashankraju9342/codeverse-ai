import katex from "katex";
// Only KaTeX's own generated markup is inserted. trust:false disallows HTML,
// links and other trusted commands in imported question math.
export function MathText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g).map((part, i) => {
        if (!part.startsWith("$")) return <span key={i}>{part}</span>;
        const block = part.startsWith("$$");
        const math = part.slice(block ? 2 : 1, block ? -2 : -1);
        return (
          <span
            key={i}
            dangerouslySetInnerHTML={{
              __html: katex.renderToString(math, {
                displayMode: block,
                throwOnError: false,
                trust: false,
                strict: "error",
                maxExpand: 200,
                maxSize: 20,
              }),
            }}
          />
        );
      })}
    </>
  );
}
