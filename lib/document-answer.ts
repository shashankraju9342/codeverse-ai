import { type Evidence, type StudyOutput } from "./ai-workspace";

type Section = { heading: string; lines: string[]; source: Evidence };
const clean = (value: string) => value.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
const headingPattern =
  /^(?:what (?:is|are)|why\b|how\b|basic (?:idea|architecture)|mathematical|key\b|core\b|common\b|applications?\b|properties\b|advantages?\b|benefits?\b|steps?\b|working\b|examples?\b|types?\b|definition\b|summary\b|important\b)/i;

function sections(source: Evidence): Section[] {
  const result: Section[] = [];
  let current: Section = { heading: "", lines: [], source };
  const flush = () => {
    if (current.lines.length) result.push(current);
  };
  const lines = source.text.split(/\r?\n/);
  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line || /^[-*_]{3,}$/.test(line)) return;
    const title = line.replace(/^#{1,6}\s+/, "").replace(/^\*\*(.*?)\*\*:?:?$/, "$1");
    const isolated = !lines[index - 1]?.trim() && !lines[index + 1]?.trim();
    const isHeading =
      title.length <= 100 &&
      !/^[-*•+]\s|^\d+[.)]\s/.test(title) &&
      (/^#{1,6}\s|^\*\*[^*]+\*\*:??$/.test(line) ||
        (headingPattern.test(title) && !/[.!]$/.test(title)) ||
        (isolated &&
          title.split(/\s+/).length <= 8 &&
          title
            .split(/\s+/)
            .every((word) => /^(?:[A-Z][\p{L}\p{N}()&/-]*|of|and|the|in|for|to)$/u.test(word))));
    if (isHeading) {
      flush();
      current = { heading: clean(title), lines: [], source };
    } else {
      current.lines.push(line);
    }
  });
  flush();
  return result;
}

function sentences(section: Section) {
  return section.lines
    .flatMap((line) => line.replace(/^[-*•+]\s+|^\d+[.)]\s+/, "").split(/(?<=[.!?])\s+(?=[A-Z])/))
    .map(clean)
    .filter((line) => line.length >= 5 && !/(?:…|\.{3})$/.test(line));
}

function boldTerm(text: string, term?: string) {
  if (term) {
    const index = text.toLowerCase().indexOf(term.toLowerCase());
    if (index >= 0)
      return `${text.slice(0, index)}**${text.slice(index, index + term.length)}**${text.slice(index + term.length)}`;
  }
  const labeled = text.match(/^(.{2,65}?)(\s*[:→]\s*|\s+[—–]\s+)(.+)$/);
  if (labeled) return `**${labeled[1]}**${labeled[2]}${labeled[3]}`;
  const subject = text.match(
    /^(.{2,65}?)\s+((?:is|are|uses?|preserves?|reduces?|extracts?|computes?|slides?)\b.*)$/i,
  );
  if (subject) return `**${subject[1]}** ${subject[2]}`;
  const words = text.split(/\s+/);
  const count = Math.min(4, words.length);
  return `**${words.slice(0, count).join(" ")}**${words.length > count ? ` ${words.slice(count).join(" ")}` : ""}`;
}

// Extract and organize source wording locally. Document search remains available
// without an AI connection and never invents missing sections or explanations.
export function formatDocumentAnswer(question: string, evidence: Evidence[]): StudyOutput {
  const overview = /\b(?:summarize|summary|overview|cheatsheet|all key ideas|review)\b/i.test(question);
  const term = clean(question)
    .replace(/^(?:what (?:is|are)|explain|describe|define|tell me about|why (?:is|are|do|does)|how (?:does|do|is|are)|what are the)\s+(?:the\s+)?/i, "")
    .replace(/[?.!]+$/, "");
  const words = term.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];

  // Detect specific intent like "why", "how", "types", "architecture"
  const isWhy = /\b(?:why|need|needed|purpose|motivation|benefit|advantages?)\b/i.test(question);
  const isHow = /\b(?:how|working|works|steps?|process|procedure|algorithm)\b/i.test(question);
  const isTypes = /\b(?:types?|kinds?|varieties|classes|categories)\b/i.test(question);

  const score = (value: string) => {
    const lower = value.toLowerCase();
    let s = words.reduce((sum, word) => sum + (lower.includes(word) ? 1 : 0), 0);
    if (term && lower.includes(term.toLowerCase())) s += 4;
    return s;
  };

  const ranked = [...evidence].sort((a, b) => score(b.text) - score(a.text));
  const all = ranked.flatMap(sections);

  // Score each section specifically
  const scoredSections = all.map((section) => {
    const headingLower = section.heading.toLowerCase();
    const textLower = section.lines.join(" ").toLowerCase();
    let s = score(headingLower) * 3 + score(textLower);

    if (isWhy && /why|need|motivation|purpose|advantage|benefit/i.test(headingLower)) s += 5;
    if (isHow && /how|working|step|process|procedure/i.test(headingLower)) s += 5;
    if (isTypes && /type|kind|category/i.test(headingLower)) s += 5;

    return { section, score: s };
  }).filter(({ score: s }) => overview || s > 0);

  scoredSections.sort((a, b) => b.score - a.score);

  const opening = scoredSections[0]?.section || all.find(
    (section) =>
      sentences(section).length &&
      (overview || !words.length || score(section.lines.join(" ")) > 0),
  );

  if (!opening) return { insufficient: true, blocks: [], cards: [], quiz: [] };

  const cite = (source: Evidence) => ({
    sourceId: source.sourceId,
    chunkId: source.id,
    quote: source.text.slice(0, 1800),
  });

  const introductory = sentences(opening).slice(0, 2);
  const seen = new Set(introductory.map((line) => line.toLowerCase()));
  const usedHeadings = new Set<string>();

  const blocks: StudyOutput["blocks"] = [
    { text: boldTerm(introductory.join(" "), term), citation: cite(opening.source) },
  ];

  // For a focused question, restrict to at most 2-3 most relevant sections
  const maxSections = overview ? 6 : (isWhy || isHow || isTypes ? 2 : 3);

  for (const { section } of scoredSections) {
    if (blocks.length >= maxSections + 1) break;

    // Skip redundant definition paragraphs that match opening
    if (/^(?:what (?:is|are)|definition)/i.test(section.heading) && blocks.length > 1) continue;

    const heading = section.heading || (isWhy ? "Why It Is Needed" : isHow ? "How It Works" : "Key Properties");
    if (usedHeadings.has(heading.toLowerCase())) continue;

    // If looking for "why", do not include unrelated sections like "types" or "parameters"
    if (isWhy && !/why|need|motivation|purpose|advantage|benefit/i.test(heading) && blocks.length >= 2) continue;
    if (isTypes && !/type|kind|category|variety/i.test(heading) && blocks.length >= 2) continue;

    const items = sentences(section)
      .filter((line) => !seen.has(line.toLowerCase()))
      .slice(0, 4);

    if (!items.length) continue;
    items.forEach((line) => seen.add(line.toLowerCase()));
    usedHeadings.add(heading.toLowerCase());

    const ordered = /basic idea|steps?|how|working|process|procedure|architecture|layers/i.test(
      heading,
    );

    blocks.push({
      text: `## ${heading}\n${items.map((line, index) => `${ordered ? `${index + 1}.` : "-"} ${boldTerm(line)}`).join("\n")}`,
      citation: cite(section.source),
    });
  }

  return { insufficient: false, blocks, cards: [], quiz: [] };
}
