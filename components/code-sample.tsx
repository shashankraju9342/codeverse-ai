"use client";
import { useState } from "react";
export function CodeSample({ code, language }: { code: string; language?: string }) {
  const [message, setMessage] = useState("");
  return (
    <div aria-label={language ? language + " code sample" : "Code sample"}>
      <button
        type="button"
        className="button secondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            setMessage("Copied");
          } catch {
            setMessage("Copy is unavailable here. Select the code to copy it.");
          }
        }}
      >
        Copy code
      </button>
      <span role="status" className="tiny">
        {message}
      </span>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}
