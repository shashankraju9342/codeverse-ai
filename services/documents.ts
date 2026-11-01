import { spawn } from "node:child_process";
import path from "node:path";
import zlib from "node:zlib";
import { createHash } from "node:crypto";
import { z } from "zod";
import { assert } from "@/server/errors";
import { splitSource, type SourceChunk } from "@/lib/ai-workspace";

export function computeSourceHash(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function extractDocx(bytes: Buffer): string {
  const limit = 1000000;
  const bounds = (offset: number, length: number) => {
    assert(
      Number.isSafeInteger(offset) && offset >= 0 && length >= 0 && offset + length <= bytes.length,
      "Invalid DOCX archive bounds.",
    );
  };
  bounds(0, 30);
  assert(bytes.readUInt32LE(0) === 0x04034b50, "Invalid DOCX signature.");
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (
      bytes.readUInt32LE(i) === 0x06054b50 &&
      i + 22 + bytes.readUInt16LE(i + 20) === bytes.length
    ) {
      eocd = i;
      break;
    }
  }
  let xml = "";
  const readEntry = (
    offset: number,
    size: number,
    expanded: number,
    method: number,
    flags: number,
  ) => {
    bounds(offset, size);
    assert(!(flags & 1) && [0, 8].includes(method), "Encrypted or unsupported DOCX compression.");
    assert(expanded <= limit, "DOCX expanded text exceeds 1 MB.", 413);
    const raw = bytes.subarray(offset, offset + size);
    const data = method === 8 ? zlib.inflateRawSync(raw, { maxOutputLength: limit }) : raw;
    assert(data.length <= limit && data.length === expanded, "Invalid or oversized DOCX text.");
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  };
  if (eocd >= 0) {
    assert(
      bytes.readUInt16LE(eocd + 4) === 0 && bytes.readUInt16LE(eocd + 6) === 0,
      "Multipart DOCX is unsupported.",
    );
    const count = bytes.readUInt16LE(eocd + 10);
    assert(
      count > 0 && count <= 1024 && count === bytes.readUInt16LE(eocd + 8),
      "DOCX has too many entries.",
    );
    let pos = bytes.readUInt32LE(eocd + 16);
    const directoryEnd = pos + bytes.readUInt32LE(eocd + 12);
    assert(directoryEnd <= eocd, "Invalid DOCX directory.");
    for (let i = 0; i < count; i++) {
      bounds(pos, 46);
      assert(bytes.readUInt32LE(pos) === 0x02014b50, "Invalid DOCX directory entry.");
      const nameLength = bytes.readUInt16LE(pos + 28);
      const next =
        pos + 46 + nameLength + bytes.readUInt16LE(pos + 30) + bytes.readUInt16LE(pos + 32);
      assert(next <= directoryEnd, "Invalid DOCX directory bounds.");
      if (bytes.toString("utf8", pos + 46, pos + 46 + nameLength) === "word/document.xml") {
        const local = bytes.readUInt32LE(pos + 42);
        bounds(local, 30);
        assert(bytes.readUInt32LE(local) === 0x04034b50, "Invalid DOCX local entry.");
        const offset = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
        xml = readEntry(
          offset,
          bytes.readUInt32LE(pos + 20),
          bytes.readUInt32LE(pos + 24),
          bytes.readUInt16LE(pos + 10),
          bytes.readUInt16LE(pos + 8),
        );
        break;
      }
      pos = next;
    }
  } else {
    // Support small archives with explicit local sizes; never guess descriptor lengths.
    let pos = 0;
    for (let i = 0; i < 1024 && pos < bytes.length; i++) {
      bounds(pos, 30);
      assert(bytes.readUInt32LE(pos) === 0x04034b50, "Invalid DOCX local entry.");
      const flags = bytes.readUInt16LE(pos + 6);
      assert(!(flags & 8), "DOCX data descriptor requires a central directory.");
      const nameLength = bytes.readUInt16LE(pos + 26);
      const offset = pos + 30 + nameLength + bytes.readUInt16LE(pos + 28);
      const size = bytes.readUInt32LE(pos + 18);
      bounds(pos + 30, nameLength);
      bounds(offset, size);
      if (bytes.toString("utf8", pos + 30, pos + 30 + nameLength) === "word/document.xml") {
        xml = readEntry(
          offset,
          size,
          bytes.readUInt32LE(pos + 22),
          bytes.readUInt16LE(pos + 8),
          flags,
        );
        break;
      }
      pos = offset + size;
    }
  }
  assert(xml, "Could not extract text from DOCX. Missing word/document.xml.");
  assert(!/<!DOCTYPE|<!ENTITY/i.test(xml), "DOCX XML entities are unsupported.");
  const text = (
    xml.match(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>|<\/w:p>|<w:(?:tab|br)\b[^>]*\/>/g) ?? []
  )
    .map((part) =>
      part.startsWith("</w:p")
        ? "\n\n"
        : /^<w:(tab|br)\b/.test(part)
          ? "\n"
          : part.replace(/<[^>]+>/g, ""),
    )
    .join("")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  assert(text.length <= 200000, "DOCX text exceeds 200,000 characters.", 413);
  return text;
}

async function pdfText(bytes: Buffer) {
  return new Promise<{ page: number; text: string }[]>((resolve, reject) => {
    const worker = spawn(
      process.execPath,
      ["--max-old-space-size=128", path.join(process.cwd(), "services/pdf-extract.mjs")],
      {
        windowsHide: true,
        stdio: ["pipe", "pipe", "ignore"],
        // Do not pass provider/database credentials into a document parser.
        env: {
          NODE_ENV: "production",
          PATH: process.env.PATH,
          SystemRoot: process.env.SystemRoot,
          TEMP: process.env.TEMP,
        },
      },
    );
    let output = "";
    const timer = setTimeout(() => worker.kill(), 15000);
    worker.stdout.on("data", (part: Buffer) => {
      output += part.toString("utf8");
      if (output.length > 1200000) worker.kill();
    });
    worker.on("error", () => {
      clearTimeout(timer);
      reject(new Error("PDF parser unavailable."));
    });
    worker.stdin.on("error", () => {});
    worker.on("close", (code) => {
      clearTimeout(timer);
      try {
        if (code !== 0)
          throw new Error(
            "Unable to extract PDF text. Use an unencrypted PDF under 80 pages or upload text.",
          );
        resolve(
          z
            .array(z.object({ page: z.number(), text: z.string() }))
            .max(80)
            .parse(JSON.parse(output)),
        );
      } catch (error) {
        reject(error);
      }
    });
    worker.stdin.end(bytes);
  });
}
export async function extractDocument(
  name: string,
  mime: string,
  bytes: Buffer,
): Promise<SourceChunk[]> {
  assert(
    bytes.length > 0 && bytes.length <= 2000000,
    "Upload must be between 1 byte and 2 MB.",
    413,
  );
  const extension = name.toLowerCase().split(".").at(-1);
  assert(
    ["pdf", "txt", "md", "markdown", "vtt", "srt", "docx"].includes(extension ?? ""),
    "Supported files: PDF, TXT, Markdown, DOCX, VTT and SRT.",
  );
  let chunks: SourceChunk[];
  if (extension === "pdf") {
    assert(
      ["application/pdf", "application/octet-stream", ""].includes(mime),
      "PDF content type mismatch.",
    );
    assert(bytes.subarray(0, 5).toString() === "%PDF-", "Invalid PDF signature.");
    chunks = (await pdfText(bytes)).flatMap((p) => splitSource(p.text, p.page));
  } else if (extension === "docx") {
    assert(
      [
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/octet-stream",
        "application/zip",
        "",
      ].includes(mime),
      "DOCX content type mismatch.",
    );
    const text = extractDocx(bytes);
    chunks = splitSource(text);
  } else {
    assert(
      !mime ||
        mime.startsWith("text/") ||
        mime === "application/octet-stream" ||
        mime === "application/x-subrip",
      "Invalid text content type.",
    );
    assert(bytes.length <= 200000, "Text files are limited to 200 KB.", 413);
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    assert(
      !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(text),
      "Binary documents are not supported.",
    );
    chunks = splitSource(text);
  }
  assert(
    chunks.length > 0 && chunks.length <= 300,
    "No readable text, or source too large. Scanned PDFs require OCR before upload.",
  );
  return chunks;
}
