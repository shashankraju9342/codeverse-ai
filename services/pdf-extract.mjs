// Runs in a short-lived child with a heap limit; never evaluates PDF JavaScript.
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const parts = [];
let bytes = 0;
for await (const part of process.stdin) {
  bytes += part.length;
  if (bytes > 2000000) process.exit(2);
  parts.push(part);
}
const task = getDocument({
  data: new Uint8Array(Buffer.concat(parts)),
  isEvalSupported: false,
  disableFontFace: true,
  useSystemFonts: false,
  stopAtErrors: true,
  verbosity: 0,
});
try {
  const pdf = await task.promise;
  if (pdf.numPages > 80) throw new Error("Page limit");
  const pages = [];
  let length = 0;
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    const text = content.items
      .map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : " ") : ""))
      .join("");
    length += text.length;
    if (length > 200000) throw new Error("Text limit");
    pages.push({ page: n, text });
    page.cleanup();
  }
  process.stdout.write(JSON.stringify(pages));
} catch {
  process.exitCode = 2;
} finally {
  await task.destroy();
}
