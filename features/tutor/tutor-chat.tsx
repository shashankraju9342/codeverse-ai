"use client";
import { useState } from "react";
import { useAction } from "@/hooks/use-action";
import { Button } from "@/components/ui/button";
import type { TutorMessage } from "@/services/ai";
export function TutorChat({
  context,
  connected,
  history,
}: {
  context: string;
  connected: boolean;
  history: { id: string; title: string; messages: TutorMessage[] }[];
}) {
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState("Explain Concept");
  const [topic, setTopic] = useState(context || "Programming foundations");
  const { run, pending, error } = useAction();
  return (
    <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
      <p className="notice">
        {connected
          ? "AI-generated explanations can be mistaken. Check important details against your course material."
          : "Development study guide: no AI provider is connected. Replies are predefined study prompts, not generated explanations."}
      </p>
      <div className="chat-controls">
        <label>
          How can I help?
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            {[
              "Explain Concept",
              "Give Hint",
              "Simplify",
              "Quiz Me",
              "Debug Code",
              "Study Plan",
              "GATE Mentor",
            ].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label>
          Learning context
          <input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={1000} />
        </label>
      </div>
      {history.length > 0 && (
        <label>
          Restore a saved conversation
          <select
            defaultValue=""
            onChange={(e) => {
              const h = history.find((h) => h.id === e.target.value);
              if (h) setMessages(h.messages);
            }}
          >
            <option value="">Select a conversation</option>
            {history.map((h) => (
              <option key={h.id} value={h.id}>
                {h.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <div>
        {messages.length ? (
          messages.map((m, i) => (
            <div className={`chat-message ${m.role}`} key={i}>
              <span className="chat-role">{m.role === "user" ? "You" : "Codeverse guide"}</span>
              {m.content}
            </div>
          ))
        ) : (
          <div className="empty">
            <h2>Start with what you’re wondering.</h2>
            <p>“Why does binary search need sorted data?” is a good place to begin.</p>
          </div>
        )}
      </div>
      <form
        className="chat-compose"
        onSubmit={(e) => {
          e.preventDefault();
          const next = [...messages, { role: "user" as const, content: input }].slice(-19);
          run<{ reply: string }>("tutor", { messages: next, context: topic, mode }, (r) => {
            setMessages([...next, { role: "assistant", content: r.reply }]);
            setInput("");
          });
        }}
      >
        <label style={{ width: "100%" }}>
          Your question
          <textarea
            required
            value={input}
            maxLength={4000}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about a concept, example, or next step…"
          />
        </label>
        <Button disabled={pending}>{pending ? "Thinking…" : "Send question"}</Button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
