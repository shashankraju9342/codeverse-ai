"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { AnswerText } from "./answer-text";
import { formatDocumentAnswer } from "@/lib/document-answer";
import answerStyles from "./answer-text.module.css";
import {
  groundedAudioScript,
  type SourceChunk,
  type Evidence,
  type StudyOutput,
  type ExplanationLevel,
} from "@/lib/ai-workspace";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileCode,
  FileText,
  Layers,
  ListChecks,
  Square,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  Volume2,
  Code2,
  Edit3,
} from "lucide-react";

type Summary = {
  id: string;
  title: string;
  folder: string;
  courseId?: string | null;
  lessonId?: string | null;
  updatedAt: string;
  _count: { sources: number; resources: number };
};

type Source = {
  id: string;
  title: string;
  kind: string;
  provenance: string;
  status: string;
  bytes?: number;
  error: string | null;
  chunks: SourceChunk[];
};

type Resource = {
  id: string;
  kind: string;
  question: string;
  level: string;
  provider: string;
  content: StudyOutput;
  createdAt?: string;
};

type Notebook = {
  id: string;
  title: string;
  folder: string;
  courseId?: string | null;
  lessonId?: string | null;
  sources: Source[];
  resources: Resource[];
};

type Context = { courseId?: string; lessonId?: string; label?: string };

async function jsonRequest(url: string, method = "GET", body?: unknown, signal?: AbortSignal) {
  const response = await fetch(url, {
    method,
    signal,
    ...(body === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Request failed.");
  return data;
}

function Citation({
  value,
  sources,
  index,
  onInspectChunk,
}: {
  value: StudyOutput["blocks"][number]["citation"];
  sources: Source[];
  index?: number;
  onInspectChunk?: (source: Source, chunk: SourceChunk) => void;
}) {
  const source = sources.find((s) => s.id === value.sourceId);
  const chunk = source?.chunks.find((c) => c.id === value.chunkId);

  return (
    <div className="mt-3 pt-2.5 border-t border-[var(--line)]/40 flex flex-wrap items-center justify-between text-xs text-[var(--muted)] gap-2">
      <div className="flex items-center gap-2 overflow-hidden text-ellipsis whitespace-nowrap min-w-0">
        {index !== undefined && (
          <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-[var(--accent)]/15 text-[var(--accent)] text-[10px] font-bold shrink-0">
            {index + 1}
          </span>
        )}
        <span className="font-semibold text-[var(--text)]/80 truncate">
          {source?.title ?? "Document"} · {chunk?.location ?? "Excerpt"}
        </span>
        <span className="text-[var(--muted)] truncate max-w-[280px] italic">“{value.quote}”</span>
      </div>
      {chunk && onInspectChunk && (
        <button
          type="button"
          className="text-[var(--accent)] hover:underline shrink-0 text-xs font-semibold"
          onClick={() => onInspectChunk(source!, chunk)}
        >
          View source passage →
        </button>
      )}
    </div>
  );
}

// Extract code blocks from markdown text to provide "Open in Playground" button
function renderFormattedAnswer(
  text: string,
  sources: Source[],
  reference: { notebook: string; resource: string; block: number },
  citation?: StudyOutput["blocks"][number]["citation"],
  onInspectChunk?: (source: Source, chunk: SourceChunk) => void,
  index?: number,
) {
  const source = sources.find((item) => item.id === citation?.sourceId);
  const chunk = source?.chunks.find((item) => item.id === citation?.chunkId);
  const citationButton = citation ? (
    <button
      type="button"
      disabled={!source || !chunk || !onInspectChunk}
      aria-label={`View source ${1 + (index ?? 0)}: ${source?.title ?? "Document"}`}
      title={`${source?.title ?? "Document"} · ${chunk?.location ?? "Excerpt"}\n${citation.quote}`}
      onClick={() => source && chunk && onInspectChunk?.(source, chunk)}
      className={answerStyles.citation}
    >
      {1 + (index ?? 0)}
    </button>
  ) : undefined;
  const codeBlockRegex = /```([\w+#-]*)\r?\n([\s\S]*?)```/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let exampleIndex = 0;

  while ((match = codeBlockRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(<AnswerText key={`txt-${lastIndex}`} text={text.slice(lastIndex, match.index)} />);
    }
    const lang = match[1] || "code";
    const code = match[2];
    parts.push(
      <div
        key={`code-${match.index}`}
        className="my-4 rounded-xl border border-[var(--line)] bg-[var(--panel2)] overflow-hidden shadow-sm"
      >
        <div className="flex items-center justify-between px-3.5 py-1.5 bg-[var(--panel)] border-b border-[var(--line)] text-xs font-mono text-[var(--muted)]">
          <span className="font-bold text-[var(--accent)] uppercase">{lang}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="px-2 py-0.5 rounded bg-[var(--panel2)] hover:bg-[var(--line)] text-xs flex items-center gap-1 transition-colors font-medium text-[var(--text)]"
              onClick={() => navigator.clipboard.writeText(code)}
            >
              <Copy className="w-3 h-3" /> Copy
            </button>
            {reference.resource && (
              <Link
                href={`/practice?notebook=${encodeURIComponent(reference.notebook)}&resource=${encodeURIComponent(reference.resource)}&block=${reference.block}&example=${exampleIndex++}`}
                className="px-2 py-0.5 rounded bg-[var(--accent)]/15 hover:bg-[var(--accent)]/25 text-xs flex items-center gap-1 transition-colors font-semibold text-[var(--accent)]"
              >
                <Code2 className="w-3 h-3" /> Open in Playground
              </Link>
            )}
          </div>
        </div>
        <pre className="p-3.5 text-xs md:text-sm font-mono overflow-x-auto text-[var(--text)] m-0 leading-relaxed bg-black/20">
          <code>{code}</code>
        </pre>
      </div>,
    );
    lastIndex = match.index + match[0].length;
  }

  if (text.slice(lastIndex).trim()) {
    parts.push(
      <AnswerText
        key={`txt-${lastIndex}`}
        text={text.slice(lastIndex)}
        citation={citationButton}
      />,
    );
  } else if (citationButton) {
    parts.push(<div key="citation">{citationButton}</div>);
  }

  return <div>{parts}</div>;
}

export function NotebookWorkspace({
  notebookId,
  context = {},
}: {
  notebookId?: string;
  context?: Context;
}) {
  const router = useRouter();
  const [notebooks, setNotebooks] = useState<Summary[]>([]);
  const [notebook, setNotebook] = useState<Notebook | null>(null);
  const [integration, setIntegration] = useState<{
    configured: boolean;
    provider?: string;
    model: string | null;
    enterprise?: string;
    audio?: string;
  } | null>(null);

  const [title, setTitle] = useState(context.label ? `${context.label} notes`.slice(0, 100) : "");
  const [folder, setFolder] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [question, setQuestion] = useState("");
  const [responseMode, setResponseMode] = useState<"ai" | "search">("ai");
  const [searchedQuestion, setSearchedQuestion] = useState<string | null>(null);
  const [pendingResponse, setPendingResponse] = useState<"ai" | "search" | null>(null);
  const [kind, setKind] = useState<string>("chat");
  const [level, setLevel] = useState<ExplanationLevel>("beginner");
  const [activeTab, setActiveTab] = useState<"chat" | "flashcards" | "quiz" | "audio" | "history">(
    "chat",
  );

  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // Provenance & Text Paste Modal/State
  const [provenance, setProvenance] = useState("");
  const [pastedText, setPastedText] = useState("");
  const [pastedTitle, setPastedTitle] = useState("");
  const [showPasteModal, setShowPasteModal] = useState(false);

  // Source Passages Inspector Modal
  const [inspectedChunk, setInspectedChunk] = useState<{
    source: Source;
    chunk: SourceChunk;
  } | null>(null);

  // Search Evidence Excerpts
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const documentAnswer = useMemo(
    () => formatDocumentAnswer(searchedQuestion ?? "", evidence),
    [searchedQuestion, evidence],
  );
  const [activeResource, setActiveResource] = useState<string | null>(null);

  // Flashcards state
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [knownCards, setKnownCards] = useState<Set<number>>(new Set());

  // Quiz state
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  // Audio Speech Synthesis state
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioSpeed, setAudioSpeed] = useState(1);
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);

  const request = useRef<AbortController | null>(null);
  const upload = useRef<XMLHttpRequest | null>(null);

  const refresh = useCallback(async () => {
    if (!notebookId) return;
    const data: Notebook = await jsonRequest(`/api/notebooks/${notebookId}`);
    setNotebook(data);
    return data;
  }, [notebookId]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      jsonRequest("/api/notebooks", "GET", undefined, controller.signal),
      notebookId
        ? jsonRequest(`/api/notebooks/${notebookId}`, "GET", undefined, controller.signal)
        : Promise.resolve(null),
    ])
      .then(([list, detail]) => {
        setNotebooks(list.notebooks);
        setIntegration(list.integration);
        if (detail) {
          setNotebook(detail);
          setTitle(detail.title);
          setFolder(detail.folder);
          setSelected(
            detail.sources.filter((s: Source) => s.status === "READY").map((s: Source) => s.id),
          );
          if (detail.resources.length > 0) {
            setActiveResource(detail.resources[0].id);
          }
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
      request.current?.abort();
      upload.current?.abort();
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [notebookId]);

  async function perform(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await action();
    } catch (e) {
      setStatus("");
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadFile(file: File, customTitle?: string) {
    if (file.size > 2000000) throw new Error("Files must be no larger than 2 MB.");
    setProgress(0);
    setStatus(`Uploading ${file.name}…`);
    try {
      const fileNameToUse = customTitle || file.name;
      const source: Source = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        upload.current = xhr;
        xhr.open("POST", `/api/notebooks/${notebookId}/sources`);
        xhr.timeout = 35000;
        xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
        xhr.setRequestHeader("X-File-Name", encodeURIComponent(fileNameToUse));
        xhr.setRequestHeader("X-Source-URL", encodeURIComponent(provenance));
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            setProgress(Math.round((e.loaded / e.total) * 100));
            if (e.loaded === e.total) setStatus("Processing document text & indexing chunks…");
          }
        };
        xhr.onload = () => {
          try {
            const data = JSON.parse(xhr.responseText);
            if (xhr.status >= 400) throw new Error(data.error ?? "Upload failed.");
            resolve(data);
          } catch (e) {
            reject(e);
          }
        };
        xhr.onerror = () => reject(new Error("Upload connection failed."));
        xhr.ontimeout = () =>
          reject(new Error("Upload timed out. Reload to check processing status."));
        xhr.onabort = () => reject(new Error("Upload cancelled."));
        xhr.send(file);
      });
      await refresh();
      if (source.status === "ERROR")
        throw new Error(source.error ?? "Document could not be processed.");
      setSelected((old) => [...old, source.id]);
      setStatus(`Source "${source.title}" is ready.`);
      setPastedText("");
      setPastedTitle("");
      setShowPasteModal(false);
    } finally {
      setProgress(null);
      upload.current = null;
    }
  }

  async function duplicateCurrentNotebook() {
    if (!notebookId) return;
    await perform(async () => {
      setStatus("Duplicating notebook…");
      const copy = await jsonRequest(`/api/notebooks/${notebookId}/duplicate`, "POST");
      router.push(`/notebooks/${copy.id}`);
    });
  }

  async function renameSourceTitle(sourceId: string, currentTitle: string) {
    const newName = window.prompt("Rename source:", currentTitle);
    if (!newName || newName.trim() === currentTitle) return;
    await perform(async () => {
      await jsonRequest(`/api/notebooks/${notebookId}/sources`, "PATCH", {
        sourceId,
        title: newName.trim(),
      });
      await refresh();
      setStatus("Source renamed.");
    });
  }

  async function generate(overrideKind?: string, overrideQuestion?: string, search = false) {
    if (busy || request.current) return;
    if (!selected.length) {
      setError("Select at least one ready source before asking a question.");
      return;
    }
    // If cloud AI is not configured, automatically route to local grounded document synthesis
    const useSearch = search || !integration?.configured;
    const requestedKind = overrideKind ?? kind;
    const requestedQuestion = overrideQuestion ?? question;

    if (!requestedQuestion.trim()) {
      setError("Please provide a question or topic to study.");
      return;
    }

    await perform(async () => {
      const controller = new AbortController();
      request.current = controller;
      setPendingResponse(useSearch ? "search" : "ai");
      setStatus(
        useSearch
          ? "Analyzing selected sources and extracting answers…"
          : "Grounding answer in sources and verifying citations…",
      );
      window.speechSynthesis?.cancel();
      setIsPlayingAudio(false);

      try {
        const data = await jsonRequest(
          `/api/notebooks/${notebookId}/study`,
          "POST",
          {
            kind: useSearch ? "search" : requestedKind,
            question: requestedQuestion,
            sourceIds: selected,
            level,
          },
          controller.signal,
        );

        if (useSearch) {
          setEvidence(data.evidence);
          setSearchedQuestion(requestedQuestion);
          setResponseMode("search");
          setStatus(
            data.evidence.length
              ? `Found ${data.evidence.length} matching source passages.`
              : "No matching excerpts found. Try adjusting keywords.",
          );
        } else {
          setResponseMode("ai");
          setNotebook((current) =>
            current
              ? {
                  ...current,
                  resources: [
                    data,
                    ...current.resources.filter((resource) => resource.id !== data.id),
                  ],
                }
              : current,
          );
          setActiveResource(data.id);
          setStatus("Saved to study history with verified source citations.");
          // Reset tool specific interactive states
          setCardIndex(0);
          setCardFlipped(false);
          setKnownCards(new Set());
          setQuizAnswers({});

          // Auto-select corresponding tab
          if (["flashcards"].includes(requestedKind)) setActiveTab("flashcards");
          else if (["quiz", "practice"].includes(requestedKind)) setActiveTab("quiz");
          else if (["audio-overview"].includes(requestedKind)) setActiveTab("audio");
          else if (
            [
              "summary",
              "detailed-summary",
              "revision-notes",
              "glossary",
              "study-guide",
              "formula-sheet",
              "faq",
              "comparison",
              "study-plan",
            ].includes(requestedKind)
          ) {
            setActiveTab("chat");
          } else {
            setActiveTab("chat");
          }
        }
      } finally {
        request.current = null;
        setPendingResponse(null);
      }
    });
  }

  // Audio Text-to-Speech handler
  const playAudioSummary = (script: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      alert("Speech synthesis is not supported in this browser.");
      return;
    }

    if (isPlayingAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = script;
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = audioSpeed;
    utterance.onend = () => setIsPlayingAudio(false);
    utterance.onerror = () => setIsPlayingAudio(false);

    speechRef.current = utterance;
    window.speechSynthesis.speak(utterance);
    setIsPlayingAudio(true);
  };

  const currentResource = notebook?.resources.find((r) => r.id === activeResource);

  const filteredNotebooks = notebooks.filter(
    (n) =>
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.folder.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  if (loading)
    return (
      <p role="status" className="p-8 text-center text-muted">
        Loading your AI Study Notebook…
      </p>
    );

  // ==========================================
  // VIEW 1: NOTEBOOK DASHBOARD (NO ID SELECTED)
  // ==========================================
  if (!notebookId || !notebook) {
    return (
      <div className="stack space-y-6">
        <section className="notebook-provider flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="w-5 h-5 text-[var(--accent)]" />
              <strong className="text-lg">CodeVerse AI Study Notebook</strong>
            </div>
            <p className="tiny text-muted mt-1">
              NotebookLM-inspired document learning & grounded research ·{" "}
              {integration?.configured
                ? `Configured model (connection unverified): ${integration.model}`
                : "AI Not Connected · Offline source search ready"}{" "}
              · Enterprise: {integration?.enterprise ?? "Not Connected"}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const el = document.getElementById("create-notebook-card");
                el?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              + New Notebook
            </Button>
          </div>
        </section>

        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}

        {/* Quick Start Subjects */}
        <section className="card stack">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold">Quick-Start Learning Notebooks</h3>
              <p className="tiny text-muted">
                Initialize a structured study notebook for computer science and GATE topics.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-2">
            {[
              { title: "Data Structures & Algorithms", folder: "Core CS" },
              { title: "Operating Systems Revision", folder: "GATE CSE" },
              { title: "Database Management Systems", folder: "GATE CSE" },
              { title: "Computer Networks & Protocols", folder: "Core CS" },
              { title: "Compiler Design & TOC", folder: "GATE CSE" },
              { title: "Python Programming Mastery", folder: "Languages" },
              { title: "AI & Machine Learning Foundations", folder: "Emerging Tech" },
              { title: "Computer Organization & Architecture", folder: "GATE CSE" },
            ].map((tmpl, idx) => (
              <button
                key={idx}
                type="button"
                className="text-left p-3 rounded-lg border border-[var(--line)] bg-[var(--panel2)] hover:border-[var(--accent)] transition-all flex flex-col justify-between"
                onClick={() => {
                  setTitle(tmpl.title);
                  setFolder(tmpl.folder);
                  const el = document.getElementById("create-notebook-card");
                  el?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <span className="tiny text-[var(--accent)] font-medium">{tmpl.folder}</span>
                <span className="text-sm font-semibold mt-1">{tmpl.title}</span>
                <span className="tiny text-muted mt-2">Click to start →</span>
              </button>
            ))}
          </div>
        </section>

        {/* Create Notebook Form */}
        <section id="create-notebook-card" className="card stack">
          <h2 className="text-lg font-bold">Create a Personal Study Notebook</h2>
          {context.label && (
            <p className="notice">
              Linked with {context.label}.{" "}
              {context.lessonId &&
                "The published lesson text will be added automatically as your first source."}
            </p>
          )}
          <form
            className="stack space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void perform(async () => {
                const created = await jsonRequest("/api/notebooks", "POST", {
                  title,
                  folder,
                  ...(context.courseId ? { courseId: context.courseId } : {}),
                  ...(context.lessonId ? { lessonId: context.lessonId } : {}),
                });
                router.push(`/notebooks/${created.id}`);
              });
            }}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium">Notebook Title *</span>
                <input
                  required
                  maxLength={100}
                  aria-label="Notebook title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Operating Systems Paging & Virtual Memory"
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--panel)]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium">Folder / Subject / Tag</span>
                <input
                  maxLength={60}
                  aria-label="Folder or topic"
                  value={folder}
                  onChange={(e) => setFolder(e.target.value)}
                  placeholder="e.g. GATE CSE / Computer Systems"
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--panel)]"
                />
              </label>
            </div>
            <Button disabled={busy || !title.trim()} className="self-start">
              {busy ? "Creating…" : "Create & Open Notebook"}
            </Button>
          </form>
        </section>

        {/* Existing Notebooks List */}
        <section id="my-notebooks" className="stack space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">My Study Notebooks ({notebooks.length})</h2>
            <div className="relative w-64">
              <input
                type="text"
                placeholder="Search notebooks…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg border border-[var(--line)] bg-[var(--panel2)]"
              />
              <Search className="w-4 h-4 text-muted absolute left-2.5 top-2.5" />
            </div>
          </div>

          {!filteredNotebooks.length && (
            <p className="notice">
              {searchQuery
                ? "No notebooks match your search."
                : "No notebooks yet. Create your first notebook above."}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {filteredNotebooks.map((n) => (
              <article
                key={n.id}
                className="card flex flex-col justify-between hover:border-[var(--accent)] transition-all"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="tiny text-[var(--accent)] font-semibold">
                      {n.folder || "General"}
                    </span>
                    <span className="tiny text-muted">
                      {new Date(n.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <h3 className="text-base font-bold mt-2">
                    <Link href={`/notebooks/${n.id}`} className="hover:underline">
                      {n.title}
                    </Link>
                  </h3>
                  <p className="tiny text-muted mt-2">
                    📚 {n._count.sources} sources · 💡 {n._count.resources} saved study resources
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[var(--line)] flex items-center justify-between">
                  <Link className="text-link text-xs font-medium" href={`/notebooks/${n.id}`}>
                    Open workspace →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // ==========================================
  // VIEW 2: 3-PANEL NOTEBOOK WORKSPACE
  // ==========================================
  return (
    <div className="stack space-y-4">
      {/* Top Breadcrumb & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[var(--line)]">
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/notebooks" className="text-link text-sm font-medium flex items-center gap-1">
            ← My Notebooks
          </Link>
          <span className="text-muted">/</span>
          <h2 className="text-lg font-bold">{notebook.title}</h2>
          {notebook.folder && (
            <span className="tiny px-2 py-0.5 rounded-full border border-[var(--line)] bg-[var(--panel2)] text-muted">
              {notebook.folder}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => void duplicateCurrentNotebook()}
            title="Duplicate Notebook"
          >
            <Copy className="w-3.5 h-3.5" /> Duplicate
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={busy}
            onClick={() => {
              if (
                window.confirm(
                  "Permanently delete this notebook and all its sources and study tools?",
                )
              ) {
                void perform(async () => {
                  await jsonRequest(`/api/notebooks/${notebook.id}`, "DELETE");
                  router.push("/notebooks");
                });
              }
            }}
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete notebook
          </Button>
        </div>
      </div>

      <details className="card">
        <summary className="cursor-pointer text-sm font-semibold">Notebook settings</summary>
        <form
          className="stack mt-3"
          onSubmit={(event) => {
            event.preventDefault();
            void perform(async () => {
              await jsonRequest(`/api/notebooks/${notebook.id}`, "PATCH", { title, folder });
              await refresh();
              setStatus("Notebook settings saved.");
            });
          }}
        >
          <label>
            Notebook title
            <input
              aria-label="Notebook title"
              required
              maxLength={100}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label>
            Folder or topic
            <input
              aria-label="Folder or topic"
              maxLength={60}
              value={folder}
              onChange={(event) => setFolder(event.target.value)}
            />
          </label>
          <Button disabled={busy || !title.trim()}>Save name and folder</Button>
        </form>
      </details>
      {/* Provider & Grounding Notice Banner */}
      <section className="notebook-provider py-2 px-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="w-4 h-4 text-[var(--accent)]" />
          <span>
            <strong>Grounded Assistant:</strong> {integration?.provider ?? "CodeVerse Grounded AI"}
            {integration?.configured ? " · Configured (connection unverified)" : " · Not Connected"}
          </span>
          <span className="text-muted">|</span>
          <span className="text-muted">
            {selected.length} of {notebook.sources.length} sources selected for grounding
          </span>
        </div>
        <div className="text-muted text-xs">
          Audio: {integration?.audio ?? "Browser read-aloud"} · Enterprise:{" "}
          {integration?.enterprise ?? "Not Connected"}
        </div>
      </section>

      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}

      {status && (
        <p className="tiny text-muted" role="status" aria-live="polite">
          💡 {status}
        </p>
      )}

      {/* 3-Panel Main Workspace */}
      <div className="notebook-3col">
        {/* ================================================== */}
        {/* LEFT PANEL: SOURCES & DOCUMENT INGESTION           */}
        {/* ================================================== */}
        <aside className="card flex flex-col h-full overflow-hidden p-4 space-y-3">
          <div className="shrink-0 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[var(--accent)]" />
                Sources ({notebook.sources.length})
              </h3>
              {notebook.sources.length > 0 && (
                <div className="flex gap-2 tiny">
                  <button
                    type="button"
                    className="text-link"
                    onClick={() =>
                      setSelected(
                        notebook.sources.filter((s) => s.status === "READY").map((s) => s.id),
                      )
                    }
                  >
                    All
                  </button>
                  <span className="text-muted">/</span>
                  <button type="button" className="text-link" onClick={() => setSelected([])}>
                    None
                  </button>
                </div>
              )}
            </div>

            <p className="tiny text-muted">
              Check the sources you want to ground answers in. Only checked documents are sent to
              the AI retrieval engine.
            </p>
          </div>

          <div className="flex-1 overflow-y-auto min-h-0 pr-1 space-y-3 notebook-scroll">
            {/* Drag & Drop Upload Zone */}
            <div
              className={`source-dropzone ${dragActive ? "active" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void perform(() => uploadFile(file));
              }}
              onClick={() => {
                document.getElementById("file-upload-input")?.click();
              }}
            >
              <UploadCloud className="w-6 h-6 text-[var(--accent)] mx-auto mb-1.5" />
              <p className="text-xs font-semibold">Drop document or click to browse</p>
              <p className="tiny text-muted mt-1">PDF, DOCX, TXT, Markdown (≤ 2 MB)</p>
              <input
                id="file-upload-input"
                type="file"
                aria-label="Upload study source"
                className="hidden"
                accept=".pdf,.docx,.txt,.md,.markdown,.vtt,.srt"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void perform(() => uploadFile(file));
                }}
              />
            </div>

            {progress !== null && (
              <div className="space-y-1">
                <div className="flex justify-between tiny font-medium">
                  <span>Upload progress</span>
                  <span>{progress}%</span>
                </div>
                <progress max={100} value={progress} className="w-full h-1.5 rounded-full" />
              </div>
            )}

            {/* Quick Paste Text Drawer Toggle */}
            <button
              type="button"
              className="w-full py-1.5 px-3 rounded-lg border border-[var(--line)] bg-[var(--panel2)] hover:bg-[var(--panel)] text-xs font-medium text-left flex items-center justify-between"
              onClick={() => setShowPasteModal(!showPasteModal)}
            >
              <span className="flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5 text-muted" /> Paste notes or transcript
              </span>
              <span className="text-muted">{showPasteModal ? "▲" : "▼"}</span>
            </button>

            {showPasteModal && (
              <div className="p-3 rounded-lg border border-[var(--line)] bg-[var(--panel2)] space-y-2">
                <input
                  type="text"
                  placeholder="Source title (e.g. Lecture 4 Notes)"
                  value={pastedTitle}
                  onChange={(e) => setPastedTitle(e.target.value)}
                  maxLength={100}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-[var(--line)] bg-[var(--panel)]"
                />
                <textarea
                  rows={4}
                  placeholder="Paste text, notes, or lecture transcript here…"
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  maxLength={200000}
                  className="w-full p-2 text-xs rounded border border-[var(--line)] bg-[var(--panel)] font-mono"
                />
                <input
                  type="url"
                  placeholder="Optional Source URL (provenance)"
                  value={provenance}
                  onChange={(e) => setProvenance(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-[var(--line)] bg-[var(--panel)]"
                />
                <Button
                  size="sm"
                  disabled={busy || !pastedText.trim()}
                  onClick={() =>
                    void perform(() =>
                      uploadFile(
                        new File([pastedText], `${pastedTitle.trim() || "pasted-source"}.txt`, {
                          type: "text/plain",
                        }),
                        pastedTitle.trim() || "Pasted Notes",
                      ),
                    )
                  }
                >
                  Save & Index Text
                </Button>
              </div>
            )}

            {/* Sources List */}
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {!notebook.sources.length && (
                <p className="tiny text-muted text-center py-4">
                  No sources yet. Upload a document or paste text above.
                </p>
              )}

              {notebook.sources.map((s) => (
                <div
                  key={s.id}
                  className={`p-2.5 rounded-lg border transition-all ${
                    selected.includes(s.id)
                      ? "border-[var(--accent)] bg-[var(--panel)]"
                      : "border-[var(--line)] bg-[var(--panel2)] opacity-75"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      disabled={busy || s.status !== "READY"}
                      checked={selected.includes(s.id)}
                      onChange={(e) =>
                        setSelected((old) =>
                          e.target.checked ? [...old, s.id] : old.filter((id) => id !== s.id),
                        )
                      }
                      className="mt-1"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {s.kind === "pdf" ? (
                          <FileText className="w-3.5 h-3.5 text-red-400 shrink-0" />
                        ) : s.kind === "docx" ? (
                          <FileText className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        ) : (
                          <FileCode className="w-3.5 h-3.5 text-green-400 shrink-0" />
                        )}
                        <strong className="text-xs truncate block" title={s.title}>
                          {s.title}
                        </strong>
                      </div>

                      <div className="flex items-center gap-2 tiny text-muted mt-1">
                        <span>{s.chunks.length} chunks</span>
                        {s.bytes ? <span>· {Math.round(s.bytes / 1024)} KB</span> : null}
                        <span
                          className={`font-semibold ${
                            s.status === "READY"
                              ? "text-green-400"
                              : s.status === "PROCESSING"
                                ? "text-amber-400"
                                : "text-red-400"
                          }`}
                        >
                          · {s.status}
                        </span>
                      </div>

                      {s.error && <p className="tiny text-red-400 mt-1">{s.error}</p>}

                      <div className="flex items-center gap-2 mt-2 pt-1 border-t border-[var(--line)]">
                        <button
                          type="button"
                          className="tiny text-link"
                          onClick={() => {
                            if (s.chunks.length > 0) {
                              setInspectedChunk({ source: s, chunk: s.chunks[0] });
                            }
                          }}
                        >
                          Inspect passages
                        </button>
                        <span className="text-muted tiny">·</span>
                        <button
                          type="button"
                          className="tiny text-muted hover:text-[var(--text)]"
                          onClick={() => void renameSourceTitle(s.id, s.title)}
                        >
                          Rename
                        </button>
                        <span className="text-muted tiny">·</span>
                        <button
                          type="button"
                          className="tiny text-red-400 hover:underline"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete source "${s.title}"? Derived quotations in this notebook will also be removed.`,
                              )
                            ) {
                              void perform(async () => {
                                await jsonRequest(
                                  `/api/notebooks/${notebook.id}/sources`,
                                  "DELETE",
                                  {
                                    sourceId: s.id,
                                  },
                                );
                                window.speechSynthesis?.cancel();
                                setIsPlayingAudio(false);
                                setActiveResource(null);
                                setEvidence([]);
                                setSelected((old) => old.filter((id) => id !== s.id));
                                await refresh();
                              });
                            }
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* ================================================== */}
        {/* CENTER PANEL: GROUNDED AI CHAT & QUESTIONS         */}
        {/* ================================================== */}
        <section className="card flex flex-col h-full min-h-[640px] md:min-h-[700px] overflow-hidden p-4 md:p-6 space-y-3">
          {/* PINNED TOP OPTIONS & LEVEL SELECTOR */}
          <div className="shrink-0 space-y-2.5 pb-2.5 border-b border-[var(--line)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                Questions & Answers
              </h3>

              {/* Explanation Level Selector */}
              <div className="mode-tabs flex flex-wrap items-center gap-1 bg-[var(--panel2)] p-1 rounded-xl border border-[var(--line)]">
                {(["beginner", "intermediate", "advanced", "exam-prep"] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    className={`mode-pill ${level === lvl ? "active" : ""}`}
                    onClick={() => setLevel(lvl)}
                  >
                    {lvl === "exam-prep" ? "Exam Prep" : lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Prompt Suggestion Chips - COMPACT HORIZONTAL SCROLL (SAVES 180PX VERTICAL SPACE) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 notebook-scroll select-none">
              <span className="tiny font-bold text-muted uppercase tracking-wider shrink-0 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[var(--accent)]" /> Prompts:
              </span>
              {[
                "Summarize the key ideas from my sources",
                "What are the most important exam questions?",
                "Explain the core concept step-by-step",
                "Generate a formula and definitions cheatsheet",
                "Compare the key algorithms or methods",
                "Give practical code examples with walkthrough",
              ].map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="tiny px-3 py-1 rounded-full border border-[var(--line)] bg-[var(--panel2)] hover:border-[var(--accent)] hover:text-[var(--text)] transition-all shrink-0 whitespace-nowrap"
                  onClick={() => {
                    setQuestion(chip);
                    void generate("chat", chip, responseMode === "search");
                  }}
                  disabled={busy || !selected.length}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* DEDICATED INBUILT SCROLL FOR THE ANSWER FEED ONLY (SPACIOUS & EXPANDED) */}
          <div className="flex-1 overflow-y-auto min-h-[380px] md:min-h-[480px] py-3 pr-2 space-y-4 notebook-scroll">
            {pendingResponse && (
              <div className="p-5 rounded-2xl bg-[var(--panel2)] border border-[var(--accent)]/40 shadow-sm flex items-center gap-3 animate-pulse">
                <Sparkles className="w-5 h-5 text-[var(--accent)] animate-spin shrink-0" />
                <div>
                  <h4 className="font-bold text-sm text-[var(--text)]">
                    {pendingResponse === "search"
                      ? "Searching uploaded documents…"
                      : "Analyzing document & generating answer…"}
                  </h4>
                  <p className="text-xs text-[var(--muted)]">
                    {pendingResponse === "search"
                      ? "Finding matching passages in your selected documents."
                      : "Focusing precisely on your question from the attached document."}
                  </p>
                </div>
              </div>
            )}

            {responseMode === "search" ? (
              <section
                aria-label="Document search results"
                className="w-full max-w-3xl space-y-4 px-1"
              >
                {searchedQuestion !== null ? (
                  <>
                    <div className="flex justify-end mb-2">
                      <div className="max-w-[85%] px-5 py-3 rounded-full bg-[var(--panel2)] text-sm text-[var(--text)] font-medium border border-[var(--line)]">
                        {searchedQuestion}
                      </div>
                    </div>

                    {/* Action Bar for search results */}
                    {documentAnswer.blocks.length ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--line)]/50 text-xs">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            className="px-3 py-1 rounded-lg bg-[var(--panel2)] hover:bg-[var(--line)] text-xs font-semibold text-[var(--text)] flex items-center gap-1.5 transition-colors border border-[var(--line)]"
                            onClick={() => {
                              const fullText = documentAnswer.blocks.map((b) => b.text).join("\n\n");
                              void navigator.clipboard.writeText(fullText);
                              setStatus("Answer copied to clipboard.");
                            }}
                          >
                            <Copy className="w-3.5 h-3.5" /> Copy
                          </button>
                        </div>
                        <div className="flex items-center gap-2 text-[var(--muted)]">
                          <span className="px-2 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] font-semibold text-[11px] uppercase tracking-wider">
                            Grounded Notes
                          </span>
                          <span>·</span>
                          <span>{selected.length} sources grounded</span>
                        </div>
                      </div>
                    ) : null}

                    {/* Collapsible Thoughts indicator */}
                    {documentAnswer.blocks.length ? (
                      <details className="text-xs text-[var(--muted)] group">
                        <summary className="cursor-pointer list-none flex items-center gap-1.5 select-none hover:text-[var(--text)] font-semibold transition-colors py-1">
                          <span className="w-2 h-2 rounded-full bg-[var(--accent)] inline-block" />
                          <span>Thoughts</span>
                          <span className="text-[10px] text-[var(--muted)] group-open:rotate-180 transition-transform">
                            ▼
                          </span>
                        </summary>
                        <div className="mt-1.5 p-3 rounded-xl bg-[var(--panel2)]/60 border border-[var(--line)]/50 text-xs text-[var(--muted)] space-y-1">
                          <p>
                            Verified source extraction across {documentAnswer.blocks.length} key section{documentAnswer.blocks.length === 1 ? "" : "s"}.
                          </p>
                          <p>Engine: CodeVerse Grounded Document Retrieval</p>
                        </div>
                      </details>
                    ) : null}

                    {documentAnswer.blocks.length ? (
                      <>
                        <div className="space-y-4" aria-label="Answer from uploaded documents">
                          {documentAnswer.blocks.map((block, index) => (
                            <div key={index}>
                              {index > 0 && <hr className="border-[var(--line)] my-4" />}
                              {renderFormattedAnswer(
                                block.text,
                                notebook.sources,
                                { notebook: notebook.id, resource: "", block: index },
                                block.citation,
                                (source, chunk) => setInspectedChunk({ source, chunk }),
                                index,
                              )}
                            </div>
                          ))}
                        </div>
                        <details className="border-t border-[var(--line)] pt-3 text-xs text-muted">
                          <summary className="cursor-pointer font-medium hover:text-[var(--text)]">
                            Source passages ({evidence.length})
                          </summary>
                          <div className="mt-3 space-y-2">
                            {evidence.map((entry) => (
                              <button
                                key={`${entry.sourceId}-${entry.id}`}
                                type="button"
                                className="block text-link text-left hover:underline"
                                onClick={() => {
                                  const source = notebook.sources.find(
                                    (item) => item.id === entry.sourceId,
                                  );
                                  const chunk = source?.chunks.find((item) => item.id === entry.id);
                                  if (source && chunk) setInspectedChunk({ source, chunk });
                                }}
                              >
                                {entry.title} · {entry.location}
                              </button>
                            ))}
                          </div>
                        </details>
                      </>
                    ) : (
                      <p role="status" className="text-sm text-muted py-6 text-center">
                        No matching passages found. Try different keywords or select more documents.
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-muted">
                    Enter a question below to read a structured answer from your uploaded documents.
                  </p>
                )}
              </section>
            ) : currentResource ? (
              <article className="w-full max-w-3xl space-y-4 px-1">
                {/* User question pill matching NotebookLM screenshot */}
                <div className="flex justify-end mb-2">
                  <div className="max-w-[85%] px-5 py-3 rounded-full bg-[var(--panel2)] text-sm text-[var(--text)] font-medium border border-[var(--line)]">
                    {currentResource.question}
                  </div>
                </div>

                {/* Top action & status bar matching NotebookLM */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--line)]/50 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="px-3 py-1 rounded-lg bg-[var(--panel2)] hover:bg-[var(--line)] text-xs font-semibold text-[var(--text)] flex items-center gap-1.5 transition-colors border border-[var(--line)]"
                      onClick={() => {
                        const fullText = currentResource.content.blocks
                          .map((b) => b.text)
                          .join("\n\n");
                        void navigator.clipboard.writeText(fullText);
                        setStatus("Answer copied to clipboard.");
                      }}
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                    <button
                      type="button"
                      className="px-3 py-1 rounded-lg bg-[var(--panel2)] hover:bg-[var(--line)] text-xs font-semibold text-[var(--text)] flex items-center gap-1.5 transition-colors border border-[var(--line)]"
                      onClick={() => playAudioSummary(groundedAudioScript(currentResource.content))}
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" />{" "}
                      {isPlayingAudio ? "Stop Audio" : "Listen"}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 text-[var(--muted)]">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] font-semibold text-[11px] uppercase tracking-wider">
                      {currentResource.level}
                    </span>
                    <span>·</span>
                    <span>{notebook.sources.length} sources grounded</span>
                  </div>
                </div>

                {/* Collapsible Thoughts indicator */}
                <details className="text-xs text-[var(--muted)] group">
                  <summary className="cursor-pointer list-none flex items-center gap-1.5 select-none hover:text-[var(--text)] font-semibold transition-colors py-1">
                    <span className="w-2 h-2 rounded-full bg-[var(--accent)] inline-block" />
                    <span>Thoughts</span>
                    <span className="text-[10px] text-[var(--muted)] group-open:rotate-180 transition-transform">
                      ▼
                    </span>
                  </summary>
                  <div className="mt-1.5 p-3 rounded-xl bg-[var(--panel2)]/60 border border-[var(--line)]/50 text-xs text-[var(--muted)] space-y-1">
                    <p>
                      Source-grounded synthesis across {currentResource.content.blocks.length}{" "}
                      verified excerpt passages.
                    </p>
                    <p>Provider: {currentResource.provider}</p>
                  </div>
                </details>

                {currentResource.content.insufficient && (
                  <p className="notice">
                    The selected source excerpts do not contain enough information to answer this
                    question. Add or check more relevant source documents.
                  </p>
                )}

                {/* Unified, seamless NotebookLM article */}
                <div className="space-y-4">
                  {currentResource.content.blocks.map((b, i) => (
                    <div key={i}>
                      {i > 0 && <hr className="border-[var(--line)] my-4" />}
                      {renderFormattedAnswer(
                        b.text,
                        notebook.sources,
                        { notebook: notebook.id, resource: currentResource.id, block: i },
                        b.citation,
                        (source, chunk) => setInspectedChunk({ source, chunk }),
                        i,
                      )}
                    </div>
                  ))}
                </div>

                {/* Audio Overview Script if present */}
                {currentResource.content.audioOverview && (
                  <div className="p-4 rounded-xl border border-[var(--accent)] bg-[var(--panel2)] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <Volume2 className="w-5 h-5 text-[var(--accent)]" />
                        <h4 className="font-bold text-sm">
                          Audio Overview: {currentResource.content.audioOverview.title}
                        </h4>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          playAudioSummary(groundedAudioScript(currentResource.content))
                        }
                      >
                        {isPlayingAudio ? (
                          <Square className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        {isPlayingAudio ? "Stop Audio" : "Listen in Browser"}
                      </Button>
                    </div>
                    <pre className="p-3 rounded bg-[var(--panel)] text-xs font-sans whitespace-pre-wrap text-muted max-h-48 overflow-y-auto">
                      {groundedAudioScript(currentResource.content)}
                    </pre>
                  </div>
                )}
              </article>
            ) : (
              <div className="text-center py-12 text-muted space-y-2">
                <BookOpen className="w-10 h-10 mx-auto opacity-30" />
                <p className="text-sm">Select sources on the left and ask any question to study.</p>
                <p className="tiny text-muted">
                  Answers are strictly grounded with citations pointing to your documents.
                </p>
              </div>
            )}
          </div>

          {/* Chat Input & Generate Bar - PINNED AT BOTTOM */}
          <form
            className="shrink-0 pt-3 border-t border-[var(--line)] space-y-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              void generate("chat", undefined, responseMode === "search");
            }}
          >
            <fieldset className={answerStyles.responseModes} disabled={busy}>
              <legend className="tiny text-muted">Response type</legend>
              {(
                [
                  { value: "ai", label: "AI Answer" },
                  { value: "search", label: "Search Uploaded Documents" },
                ] as const
              ).map((mode) => (
                <label key={mode.value} className={answerStyles.responseChoice}>
                  <input
                    type="radio"
                    name="notebook-response-mode"
                    value={mode.value}
                    checked={responseMode === mode.value}
                    onChange={() => {
                      setResponseMode(mode.value);
                      setError("");
                      setStatus("");
                    }}
                  />
                  {mode.label}
                </label>
              ))}
            </fieldset>
            <textarea
              rows={2}
              maxLength={2000}
              aria-label="Question or topic"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void generate("chat", undefined, responseMode === "search");
                }
              }}
              disabled={busy}
              placeholder={
                responseMode === "search"
                  ? "Search your uploaded documents…"
                  : "Ask a question about your sources…"
              }
              className="w-full p-2.5 rounded-lg border border-[var(--line)] bg-[var(--panel)] text-sm focus:border-[var(--accent)] outline-none resize-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  disabled={
                    busy ||
                    !selected.length ||
                    !question.trim()
                  }
                >
                  {responseMode === "search" ? (
                    <Search className="w-3.5 h-3.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {busy
                    ? pendingResponse === "search"
                      ? "Searching…"
                      : "Generating…"
                    : responseMode === "search"
                      ? "Search Documents"
                      : "Ask AI Assistant"}
                </Button>
                {busy && (
                  <Button type="button" variant="ghost" onClick={() => request.current?.abort()}>
                    Cancel
                  </Button>
                )}
              </div>
              <span className="tiny text-muted">Enter to submit · Shift+Enter for a new line</span>
            </div>
          </form>
        </section>

        {/* ================================================== */}
        {/* RIGHT PANEL: INTERACTIVE STUDY TOOLS (TABS)        */}
        {/* ================================================== */}
        <section className="notebook-panel-right card flex flex-col h-full overflow-hidden p-4 space-y-3">
          {/* Tool Navigation Tabs - PINNED */}
          <div className="shrink-0 flex flex-wrap items-center gap-1 pb-2 border-b border-[var(--line)]">
            {[
              { id: "chat", label: "Notes", icon: FileText },
              { id: "flashcards", label: "Flashcards", icon: Layers },
              { id: "quiz", label: "Quiz", icon: ListChecks },
              { id: "audio", label: "Audio", icon: Volume2 },
              { id: "history", label: "Saved", icon: BookOpen },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeTab === tab.id
                      ? "bg-[var(--accent)] text-white shadow-sm"
                      : "text-muted hover:bg-[var(--panel2)]"
                  }`}
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tool Tab Content - INBUILT SCROLL */}
          <div className="flex-1 overflow-y-auto min-h-0 py-2 pr-1 space-y-4 notebook-scroll">
            {/* ------------------------------------------------ */}
            {/* TAB 1: NOTES & STUDY GUIDES GENERATOR            */}
            {/* ------------------------------------------------ */}
            {activeTab === "chat" && (
              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-bold">Generate Structured Notes</h4>
                  <p className="tiny text-muted">
                    Turn your selected documents into revision sheets or summaries.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    { kind: "summary", label: "Short Summary" },
                    { kind: "detailed-summary", label: "Detailed Notes" },
                    { kind: "revision-notes", label: "Revision Sheet" },
                    { kind: "glossary", label: "Key Glossary" },
                    { kind: "formula-sheet", label: "Formula Sheet" },
                    { kind: "comparison", label: "Concept Comparison" },
                    { kind: "faq", label: "FAQ Sheet" },
                    { kind: "study-guide", label: "Full Study Guide" },
                  ].map((nItem) => (
                    <Button
                      key={nItem.kind}
                      size="sm"
                      variant="secondary"
                      disabled={busy || !selected.length || !integration?.configured}
                      onClick={() => {
                        setKind(nItem.kind);
                        const q = `Generate a ${nItem.label} based on the selected documents.`;
                        setQuestion(q);
                        void generate(nItem.kind, q);
                      }}
                      className="text-xs justify-start h-9"
                    >
                      + {nItem.label}
                    </Button>
                  ))}
                </div>

                {currentResource?.content.blocks.length ? (
                  <div className="p-3 rounded-lg border border-[var(--line)] bg-[var(--panel)] space-y-2">
                    <div className="flex items-center justify-between text-xs pb-1 border-b border-[var(--line)]">
                      <span className="font-semibold text-[var(--accent)]">
                        Current Generated Notes
                      </span>
                      <button
                        type="button"
                        className="text-link tiny flex items-center gap-1"
                        onClick={() => {
                          const md = currentResource.content.blocks
                            .map((b) => {
                              const source = notebook.sources.find(
                                (item) => item.id === b.citation.sourceId,
                              );
                              const chunk = source?.chunks.find(
                                (item) => item.id === b.citation.chunkId,
                              );
                              return `${b.text}\n\nSource: ${source?.title ?? "Source"} · ${chunk?.location ?? "Excerpt"}\n> ${b.citation.quote.replaceAll("\n", "\n> ")}`;
                            })
                            .join("\n\n---\n\n");
                          const blob = new Blob([md], { type: "text/markdown" });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = `${notebook.title.replace(/\s+/g, "_")}_Notes.md`;
                          a.click();
                          setTimeout(() => URL.revokeObjectURL(url), 1000);
                        }}
                      >
                        <Download className="w-3 h-3" /> Download .md
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto space-y-3 p-3 rounded-xl bg-[var(--panel)] border border-[var(--line)]">
                      {currentResource.content.blocks.map((b, i) => (
                        <div
                          key={i}
                          className="p-2 border-b border-[var(--line)]/50 last:border-b-0"
                        >
                          <AnswerText text={b.text} />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            )}

            {/* ------------------------------------------------ */}
            {/* TAB 2: ACTIVE RECALL FLASHCARDS                  */}
            {/* ------------------------------------------------ */}
            {activeTab === "flashcards" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold">Active Recall Flashcards</h4>
                    <p className="tiny text-muted">Test memory retention from your sources.</p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy || !selected.length || !integration?.configured}
                    onClick={() => {
                      const q =
                        "Generate active recall flashcards covering core definitions and principles.";
                      setQuestion(q);
                      void generate("flashcards", q);
                    }}
                  >
                    <Sparkles className="w-3 h-3" /> Generate Deck
                  </Button>
                </div>

                {currentResource?.content.cards.length ? (
                  <div className="space-y-3">
                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between tiny text-muted">
                        <span>
                          Card {cardIndex + 1} of {currentResource.content.cards.length}
                        </span>
                        <span>
                          {knownCards.size} mastered (
                          {Math.round(
                            (knownCards.size / currentResource.content.cards.length) * 100,
                          )}
                          %)
                        </span>
                      </div>
                      <div className="w-full bg-[var(--panel)] h-1.5 rounded-full overflow-hidden border border-[var(--line)]">
                        <div
                          className="bg-green-400 h-full transition-all"
                          style={{
                            width: `${(knownCards.size / currentResource.content.cards.length) * 100}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* 3D Interactive Card */}
                    <div>
                      <button
                        type="button"
                        className="flashcard-card w-full"
                        onClick={() => setCardFlipped(!cardFlipped)}
                      >
                        <span className="tiny font-bold uppercase tracking-wider text-[var(--accent)] mb-2">
                          {cardFlipped
                            ? "Answer / Explanation (Click to flip)"
                            : "Question / Concept (Click to flip)"}
                        </span>
                        <p className="text-sm font-semibold my-auto">
                          {cardFlipped
                            ? currentResource.content.cards[cardIndex]?.back
                            : currentResource.content.cards[cardIndex]?.front}
                        </p>
                      </button>
                      {cardFlipped && (
                        <div className="mt-3 w-full text-left">
                          <Citation
                            value={currentResource.content.cards[cardIndex]?.citation}
                            sources={notebook.sources}
                          />
                        </div>
                      )}
                    </div>

                    {/* Flashcard Review Controls */}
                    <div className="flex items-center justify-between gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={cardIndex === 0}
                        onClick={() => {
                          setCardFlipped(false);
                          setCardIndex((i) => i - 1);
                        }}
                      >
                        <ChevronLeft className="w-4 h-4" /> Prev
                      </Button>

                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setKnownCards((s) => {
                              const n = new Set(s);
                              n.delete(cardIndex);
                              return n;
                            });
                            if (cardIndex < currentResource.content.cards.length - 1) {
                              setCardIndex((i) => i + 1);
                              setCardFlipped(false);
                            }
                          }}
                        >
                          Needs Review
                        </Button>
                        <Button
                          size="sm"
                          className="bg-green-600 hover:bg-green-500 text-white"
                          onClick={() => {
                            setKnownCards((s) => new Set(s).add(cardIndex));
                            if (cardIndex < currentResource.content.cards.length - 1) {
                              setCardIndex((i) => i + 1);
                              setCardFlipped(false);
                            }
                          }}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mastered
                        </Button>
                      </div>

                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={cardIndex >= currentResource.content.cards.length - 1}
                        onClick={() => {
                          setCardFlipped(false);
                          setCardIndex((i) => i + 1);
                        }}
                      >
                        Next <ChevronRight className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted border border-dashed border-[var(--line)] rounded-xl">
                    <Layers className="w-8 h-8 mx-auto opacity-40 mb-2" />
                    <p className="text-xs">No flashcards in this resource.</p>
                    <p className="tiny text-muted mt-1">
                      Click &quot;Generate Deck&quot; to produce flashcards from your sources.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* ------------------------------------------------ */}
            {/* TAB 3: INTERACTIVE QUIZ & EVALUATION             */}
            {/* ------------------------------------------------ */}
            {activeTab === "quiz" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold">Interactive Practice Quiz</h4>
                    <p className="tiny text-muted">
                      AI-generated practice with source citations. These are not authentic GATE
                      previous-year questions.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy || !selected.length || !integration?.configured}
                    onClick={() => {
                      const q =
                        "Generate an interactive assessment quiz covering key principles in the sources.";
                      setQuestion(q);
                      void generate("quiz", q);
                    }}
                  >
                    <Sparkles className="w-3 h-3" /> New Quiz
                  </Button>
                </div>

                {currentResource?.content.quiz.length ? (
                  <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
                    {currentResource.content.quiz.map((qItem, qIdx) => {
                      const selectedAns = quizAnswers[qIdx];
                      const isAnswered = selectedAns !== undefined;
                      const isCorrect = selectedAns === qItem.correct;

                      return (
                        <div key={qIdx} className="quiz-runner space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <h5 className="text-xs font-bold">
                              {qIdx + 1}. {qItem.question}
                            </h5>
                            {isAnswered && (
                              <span
                                className={`tiny font-bold ${isCorrect ? "text-green-400" : "text-red-400"}`}
                              >
                                {isCorrect ? "✓ Correct" : "✗ Review"}
                              </span>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            {qItem.options.map((opt, optIdx) => {
                              let optClass = "quiz-opt-btn";
                              if (isAnswered) {
                                if (optIdx === qItem.correct) optClass += " correct";
                                else if (optIdx === selectedAns) optClass += " incorrect";
                              }

                              return (
                                <button
                                  key={optIdx}
                                  type="button"
                                  disabled={isAnswered}
                                  className={optClass}
                                  onClick={() =>
                                    setQuizAnswers((old) => ({ ...old, [qIdx]: optIdx }))
                                  }
                                >
                                  <span className="font-mono text-xs opacity-75">
                                    {String.fromCharCode(65 + optIdx)}.
                                  </span>
                                  <span>{opt}</span>
                                </button>
                              );
                            })}
                          </div>

                          {isAnswered && (
                            <div className="p-2.5 rounded bg-[var(--panel)] border border-[var(--line)] text-xs space-y-1">
                              <p className="font-medium">{qItem.explanation}</p>
                              <Citation value={qItem.citation} sources={notebook.sources} />
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {Object.keys(quizAnswers).length > 0 && (
                      <Button size="sm" variant="secondary" onClick={() => setQuizAnswers({})}>
                        <RotateCcw className="w-3.5 h-3.5" /> Retake Quiz
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted border border-dashed border-[var(--line)] rounded-xl">
                    <ListChecks className="w-8 h-8 mx-auto opacity-40 mb-2" />
                    <p className="text-xs">No quiz questions generated yet.</p>
                    <p className="tiny text-muted mt-1">
                      Click &quot;New Quiz&quot; to generate source-grounded practice questions.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* ------------------------------------------------ */}
            {/* TAB 4: AUDIO LEARNING (AUDIO OVERVIEW / SUMMARY) */}
            {/* ------------------------------------------------ */}
            {activeTab === "audio" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold">Audio Learning & Overview</h4>
                    <p className="tiny text-muted">
                      Listen to the cited summary of your documents.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy || !selected.length || !integration?.configured}
                    onClick={() => {
                      const q =
                        "Create a concise spoken summary of the core ideas, with a source citation for each paragraph.";
                      setQuestion(q);
                      void generate("audio-overview", q);
                    }}
                  >
                    <Volume2 className="w-3 h-3" /> Generate Audio
                  </Button>
                </div>

                <div className="audio-card space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      <Volume2 className="w-5 h-5 text-[var(--accent)]" />
                      <span className="text-xs font-semibold">Web Speech Audio Player</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {[0.75, 1, 1.25, 1.5].map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          className={`tiny px-2 py-0.5 rounded border border-[var(--line)] ${
                            audioSpeed === spd
                              ? "bg-[var(--accent)] text-white"
                              : "bg-[var(--panel)] text-muted"
                          }`}
                          onClick={() => setAudioSpeed(spd)}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {currentResource?.content.audioOverview ? (
                    <div className="space-y-3">
                      <Button
                        className="w-full"
                        onClick={() =>
                          playAudioSummary(groundedAudioScript(currentResource.content))
                        }
                      >
                        {isPlayingAudio ? (
                          <Square className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4" />
                        )}
                        {isPlayingAudio ? "Stop Audio Summary" : "Play Audio Summary"}
                      </Button>

                      <div>
                        <span className="tiny font-bold uppercase tracking-wider text-muted">
                          Cited Summary Transcript:
                        </span>
                        <div className="audio-transcript-box mt-1">
                          <pre className="font-sans whitespace-pre-wrap text-xs text-muted m-0">
                            {groundedAudioScript(currentResource.content)}
                          </pre>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-6 text-muted border border-dashed border-[var(--line)] rounded-xl">
                      <Volume2 className="w-8 h-8 mx-auto opacity-40 mb-2" />
                      <p className="text-xs">No audio summary generated for this notebook.</p>
                      <p className="tiny text-muted mt-1">
                        Click &quot;Generate Audio&quot; to create a cited summary for browser
                        read-aloud.
                      </p>
                    </div>
                  )}

                  <p className="tiny text-muted pt-2 border-t border-[var(--line)]">
                    Browser read-aloud uses your system voice, which may use an online speech
                    service. Speed changes apply on the next playback. This is not NotebookLM audio.
                  </p>
                </div>
              </div>
            )}

            {/* ------------------------------------------------ */}
            {/* TAB 5: SAVED RESOURCES & HISTORY                 */}
            {/* ------------------------------------------------ */}
            {activeTab === "history" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold">
                    Saved Study Resources ({notebook.resources.length})
                  </h4>
                </div>

                {!notebook.resources.length && (
                  <p className="tiny text-muted text-center py-6">
                    No saved study resources yet in this notebook.
                  </p>
                )}

                <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                  {notebook.resources.map((r) => (
                    <div
                      key={r.id}
                      className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 transition-all ${
                        activeResource === r.id
                          ? "border-[var(--accent)] bg-[var(--panel)]"
                          : "border-[var(--line)] bg-[var(--panel2)]"
                      }`}
                    >
                      <button
                        type="button"
                        className="text-left font-medium hover:underline truncate flex-1"
                        onClick={() => {
                          window.speechSynthesis?.cancel();
                          setIsPlayingAudio(false);
                          setCardIndex(0);
                          setCardFlipped(false);
                          setKnownCards(new Set());
                          setQuizAnswers({});
                          setEvidence([]);
                          setActiveResource(r.id);
                          setResponseMode("ai");
                          if (r.kind === "flashcards") setActiveTab("flashcards");
                          else if (["quiz", "practice"].includes(r.kind)) setActiveTab("quiz");
                          else if (r.kind === "audio-overview") setActiveTab("audio");
                          else setActiveTab("chat");
                        }}
                      >
                        <span className="text-[var(--accent)] capitalize">
                          [{r.kind.replaceAll("-", " ")}]
                        </span>{" "}
                        {r.question}
                      </button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() =>
                          void perform(async () => {
                            await jsonRequest(`/api/notebooks/${notebook.id}/resources`, "DELETE", {
                              resourceId: r.id,
                            });
                            if (activeResource === r.id) {
                              window.speechSynthesis?.cancel();
                              setIsPlayingAudio(false);
                              setActiveResource(null);
                            }
                            await refresh();
                          })
                        }
                        title="Delete saved resource"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-muted hover:text-red-400" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Inspect Source Passages Modal */}
      {inspectedChunk && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="card max-w-2xl w-full max-h-[80vh] flex flex-col p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--line)]">
              <div>
                <h3 className="text-base font-bold">{inspectedChunk.source.title}</h3>
                <p className="tiny text-muted">Source Chunks & Extracted Text Passages</p>
              </div>
              <button
                type="button"
                className="text-muted hover:text-[var(--text)] text-sm font-bold"
                onClick={() => setInspectedChunk(null)}
              >
                ✕ Close
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-2">
              {inspectedChunk.source.chunks.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-lg border border-[var(--line)] bg-[var(--panel2)] text-xs"
                >
                  <div className="flex items-center justify-between text-muted mb-1 font-semibold">
                    <span>{c.location}</span>
                    <span className="tiny font-mono">Chunk ID: {c.id}</span>
                  </div>
                  <p className="ai-text font-mono text-muted">{c.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
