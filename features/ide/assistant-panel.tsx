"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { codingActions, type CodeProposal } from "@/lib/ai-workspace";

type History = { id: string; prompt: string; status: string; result: CodeProposal | null };
export function AssistantPanel({
  files,
  file,
  language,
  selection,
  diagnostics,
  projectId,
  authenticated,
  onApply,
}: {
  files: Record<string, string>;
  file: string;
  language: string;
  selection: string;
  diagnostics: string;
  projectId?: string;
  authenticated: boolean;
  onApply: (proposal: CodeProposal, undo: boolean) => void;
}) {
  const [connection, setConnection] = useState({
    configured: false,
    state: "Checking connection…",
  });
  const [history, setHistory] = useState<History[]>([]);
  const [action, setAction] = useState<(typeof codingActions)[number]>("Explain");
  const [prompt, setPrompt] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [proposal, setProposal] = useState<CodeProposal | null>(null);
  const [undo, setUndo] = useState<CodeProposal | null>(null);
  const [includeSelection, setIncludeSelection] = useState(true);
  const [partial, setPartial] = useState("");
  const [width, setWidth] = useState(100);
  const active = useRef<{ id: string; controller: AbortController } | null>(null);
  useEffect(() => {
    if (!authenticated) return;
    const controller = new AbortController();
    void fetch("/api/playground/assistant", { signal: controller.signal })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error);
        setConnection(data);
        setHistory(data.history);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setStatus(e.message);
      });
    return () => {
      controller.abort();
      active.current?.controller.abort();
    };
  }, [authenticated]);
  async function send() {
    if (busy) return;
    const id = crypto.randomUUID(),
      controller = new AbortController();
    active.current = { id, controller };
    setBusy(true);
    setProposal(null);
    setPartial("");
    setStatus("Connecting to Cursor…");
    try {
      const response = await fetch("/api/playground/assistant", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          projectId,
          action,
          prompt,
          language,
          file,
          files,
          selection: includeSelection && files[file]?.includes(selection) ? selection : "",
          diagnostics: diagnostics.slice(0, 12000),
          history: history
            .slice(0, 3)
            .reverse()
            .flatMap((h) => [
              { role: "user", content: h.prompt.slice(0, 6000) },
              ...(h.result
                ? [{ role: "assistant", content: h.result.explanation.slice(0, 6000) }]
                : []),
            ]),
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? "Request failed.");
      }
      const reader = response.body!.getReader(),
        decoder = new TextDecoder();
      let pending = "",
        complete = false;
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          pending += decoder.decode(value, { stream: true });
          let index: number;
          while ((index = pending.indexOf("\n")) >= 0) {
            const event = JSON.parse(pending.slice(0, index));
            pending = pending.slice(index + 1);
            if (event.type === "status") setStatus(event.text);
            if (event.type === "text") setPartial((p) => (p + event.text).slice(-30000));
            if (event.type === "error") throw new Error(event.text);
            if (event.type === "result") {
              complete = true;
              setProposal(event.proposal);
              setConnection({ configured: true, state: "Connected · Cursor Cloud Agents" });
              setHistory((h) =>
                [
                  {
                    id,
                    prompt: `${action}: ${prompt}`,
                    status: "FINISHED",
                    result: event.proposal,
                  },
                  ...h,
                ].slice(0, 20),
              );
              setStatus("Proposal ready. Review every change before accepting.");
            }
          }
        }
      } finally {
        await reader.cancel();
      }
      if (!complete) throw new Error("Connection ended before a complete proposal arrived.");
    } catch (e) {
      setStatus(
        controller.signal.aborted
          ? "Cancelled. Your code is unchanged."
          : e instanceof Error
            ? e.message
            : "Request failed.",
      );
    } finally {
      active.current = null;
      setBusy(false);
    }
  }
  async function cancel() {
    const request = active.current;
    if (!request) return;
    request.controller.abort();
    try {
      const response = await fetch("/api/playground/assistant", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: request.id }),
      });
      if (!response.ok && response.status !== 404)
        setStatus(
          "Local request stopped; remote cancellation could not be confirmed. Check Cursor usage.",
        );
    } catch {
      setStatus("Local request stopped; remote cancellation could not be confirmed.");
    }
  }
  return (
    <section
      id="coding-assistant"
      className="card stack ai-assistant"
      style={{ width: `${width}%` }}
      aria-label="AI Coding Assistant"
    >
      <div>
        <span className="eyebrow">YOUR CODING COMPANION</span>
        <h2>AI Coding Assistant</h2>
        <p className="tiny muted">
          Cursor Cloud Agents · {authenticated ? connection.state : "Sign in to connect"}
        </p>
      </div>
      {!authenticated ? (
        <Link className="button secondary" href="/sign-in">
          Sign in to use the assistant
        </Link>
      ) : (
        <>
          <label className="tiny">
            Panel width
            <input
              type="range"
              min="75"
              max="100"
              value={width}
              onChange={(e) => setWidth(Number(e.target.value))}
            />
          </label>
          <p className="tiny muted">
            Context: {file} + {Object.keys(files).length - 1} other file(s). Sends your current
            files and execution errors to Cursor. Changes stay in preview until accepted.
          </p>
          {selection && files[file]?.includes(selection) && (
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={includeSelection}
                onChange={(e) => setIncludeSelection(e.target.checked)}
              />
              Use selected code ({selection.length} characters)
            </label>
          )}
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <label>
              Assistant task
              <select
                value={action}
                onChange={(e) => setAction(e.target.value as typeof action)}
                disabled={busy}
              >
                {codingActions.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <label>
              Instructions
              <textarea
                rows={3}
                maxLength={4000}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Explain this code, diagnose an error, or propose an improvement…"
                required
                disabled={busy}
              />
            </label>
            <div className="row wrap">
              <Button type="submit" disabled={busy || !connection.configured || !prompt.trim()}>
                Ask Cursor
              </Button>
              {busy && (
                <Button type="button" variant="secondary" onClick={() => void cancel()}>
                  Cancel request
                </Button>
              )}
            </div>
          </form>
          {!connection.configured && (
            <p className="notice">
              Not Connected. An administrator must configure CURSOR_API_KEY and enable no-repository
              cloud access. No simulated responses are shown.
            </p>
          )}
          <p role="status" aria-live="polite" className="tiny">
            {status}
          </p>
          {busy && partial && (
            <details>
              <summary>Live provider response (unvalidated)</summary>
              <pre className="ai-code">{partial}</pre>
            </details>
          )}
          {proposal && (
            <div className="stack">
              <p className="ai-text">{proposal.explanation}</p>
              {proposal.changes.map((c) => (
                <details key={c.file} open>
                  <summary>{c.file} · proposed change</summary>
                  <div className="ai-diff">
                    <div>
                      <h4>− Current</h4>
                      <pre>{c.before}</pre>
                    </div>
                    <div>
                      <h4>+ Proposed</h4>
                      <pre>{c.after}</pre>
                    </div>
                  </div>
                </details>
              ))}
              {proposal.changes.length > 0 && (
                <div className="row wrap">
                  <Button
                    disabled={busy}
                    onClick={() => {
                      try {
                        onApply(proposal, false);
                        setUndo(proposal);
                        setProposal(null);
                        setStatus("Accepted in editor. Save your project to persist changes.");
                      } catch (e) {
                        setStatus((e as Error).message);
                      }
                    }}
                  >
                    Accept changes
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setProposal(null);
                      setStatus("Proposal rejected. Code unchanged.");
                    }}
                  >
                    Reject
                  </Button>
                </div>
              )}
            </div>
          )}
          {undo && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                try {
                  onApply(undo, true);
                  setUndo(null);
                  setStatus("Accepted changes undone. Save to persist.");
                } catch (e) {
                  setStatus((e as Error).message);
                }
              }}
            >
              Undo accepted changes
            </Button>
          )}
          <details>
            <summary>Conversation history ({history.length})</summary>
            {history.map((h) => (
              <article className="ai-history" key={h.id}>
                <strong>{h.prompt}</strong>
                <p className="tiny muted">{h.status}</p>
                {h.result && <p className="ai-text">{h.result.explanation}</p>}
              </article>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
