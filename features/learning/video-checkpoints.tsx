"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requestId } from "@/lib/request-id";
import { formatVideoTime } from "@/lib/video/progress";
import type { PublicCheckpoint } from "@/lib/video/types";
import styles from "./video.module.css";

type CheckpointResult = {
  correct: boolean;
  passed: boolean;
  feedback?: string;
  explanation?: string;
  attempt?: { id: string; createdAt: string; feedback?: string; correct?: boolean };
};

type CheckpointResponse = CheckpointResult;

const kindLabel: Record<PublicCheckpoint["kind"], string> = {
  MCQ: "Multiple choice",
  TRUE_FALSE: "True or false",
  SHORT_ANSWER: "Short answer",
  CODING: "Coding checkpoint",
  KNOWLEDGE_CHECK: "Knowledge check",
};

export async function submitCheckpoint(
  lessonId: string,
  body:
    | { mode: "answer"; checkpointId: string; requestId: string; answer: number | string | boolean }
    | { mode: "coding-verify"; checkpointId: string; requestId: string },
) {
  const response = await fetch(
    `/api/learning/video/${encodeURIComponent(lessonId)}/checkpoint`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  const json = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(
      (json && typeof json.error === "string" && json.error) || "The checkpoint could not be saved.",
    );
  return json.data as CheckpointResponse;
}

export function verifyCodingCheckpoint(lessonId: string, checkpointId: string) {
  return submitCheckpoint(lessonId, {
    mode: "coding-verify",
    checkpointId,
    requestId: requestId(),
  });
}

export function CheckpointDialog({
  checkpoint,
  lessonId,
  codingPassed,
  onClose,
  onPassed,
  onOpenWorkspace,
}: {
  checkpoint: PublicCheckpoint;
  lessonId: string;
  codingPassed: boolean;
  onClose: (resume: boolean) => void;
  onPassed: (checkpointId: string) => void;
  onOpenWorkspace: (exerciseId: string) => void;
}) {
  const [choice, setChoice] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [result, setResult] = useState<CheckpointResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const closeRef = useRef(onClose);

  const alreadyPassed = checkpoint.passed;

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    headingRef.current?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const options =
    checkpoint.kind === "TRUE_FALSE" && checkpoint.options.length === 0
      ? ["True", "False"]
      : checkpoint.options;
  const isChoice = checkpoint.kind === "MCQ" || checkpoint.kind === "KNOWLEDGE_CHECK" || checkpoint.kind === "TRUE_FALSE";
  const isShort = checkpoint.kind === "SHORT_ANSWER";
  const isCoding = checkpoint.kind === "CODING";
  const passed = alreadyPassed || Boolean(result?.correct);

  async function submit() {
    if (busy || passed) return;
    setError("");
    setBusy(true);
    try {
      let answer: number | string | boolean;
      if (isChoice) {
        if (choice === null) throw new Error("Choose an answer first.");
        answer = checkpoint.kind === "TRUE_FALSE" ? choice === 0 : choice;
      } else if (isShort) {
        if (!text.trim()) throw new Error("Enter a short answer first.");
        answer = text;
      } else {
        throw new Error("Open the coding workspace to complete this checkpoint.");
      }
      const data = await submitCheckpoint(lessonId, {
        mode: "answer",
        checkpointId: checkpoint.id,
        requestId: requestId(),
        answer,
      });
      setResult(data);
      if (data.correct) onPassed(checkpoint.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The checkpoint could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCoding() {
    if (verifyBusy || passed) return;
    setError("");
    setVerifyBusy(true);
    try {
      const data = await verifyCodingCheckpoint(lessonId, checkpoint.id);
      setResult(data);
      if (data.correct) onPassed(checkpoint.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The checkpoint could not be verified.");
    } finally {
      setVerifyBusy(false);
    }
  }

  function retry() {
    setResult(null);
    setError("");
    setChoice(null);
    setText("");
  }

  return (
    <div
      className={styles.dialogBackdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose(false);
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkpoint-title"
      >
        <div className={styles.dialogHeader}>
          <div>
            <h2 id="checkpoint-title" ref={headingRef} tabIndex={-1}>
              {kindLabel[checkpoint.kind]}
            </h2>
            <p className={styles.dialogMeta}>
              <span>Paused at {formatVideoTime(checkpoint.timestampSeconds)}</span>
              <span>{checkpoint.required ? "Required to complete the lesson" : "Optional practice"}</span>
              <span>
                {checkpoint.attempts === 0
                  ? "First attempt"
                  : `${checkpoint.attempts} attempt${checkpoint.attempts === 1 ? "" : "s"} so far`}
              </span>
            </p>
          </div>
          <button
            type="button"
            className={styles.workspaceClose}
            onClick={() => onClose(false)}
            aria-label="Close checkpoint"
          >
            Close
          </button>
        </div>

        <p className={styles.dialogPrompt}>{checkpoint.prompt}</p>

        {!isCoding && !passed && (
          <>
            {isChoice && (
              <div className={styles.optionList} role="radiogroup" aria-label="Answer options">
                {options.map((option, index) => (
                  <label
                    key={`${checkpoint.id}-${index}`}
                    className={`${styles.option} ${choice === index ? styles.optionSelected : ""}`}
                  >
                    <input
                      type="radio"
                      name={`checkpoint-${checkpoint.id}`}
                      value={index}
                      checked={choice === index}
                      onChange={() => setChoice(index)}
                      autoFocus={index === 0}
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            )}
            {isShort && (
              <input
                className={styles.answerInput}
                value={text}
                maxLength={2000}
                placeholder="Type your answer"
                aria-label="Short answer"
                autoFocus
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void submit();
                }}
              />
            )}
          </>
        )}

        {isCoding && (
          <div className={styles.codeStatus}>
            {passed ? (
              <span className={styles.checkpointStatusPassed}>
                <CheckCircle2 size={15} aria-hidden="true" /> Coding checkpoint passed.
              </span>
            ) : codingPassed ? (
              <>
                <span>A passing solution is saved for the linked exercise.</span>
                <button
                  type="button"
                  className={styles.codeVerify}
                  onClick={() => void verifyCoding()}
                  disabled={verifyBusy}
                >
                  {verifyBusy ? "Verifying…" : "Verify checkpoint"}
                </button>
              </>
            ) : (
              <>
                <span>
                  Solve the linked exercise in the coding workspace. A passing submission unlocks
                  verification here.
                </span>
                {checkpoint.exerciseId && (
                  <button
                    type="button"
                    className={styles.codeVerify}
                    onClick={() => onOpenWorkspace(checkpoint.exerciseId!)}
                  >
                    Open coding workspace
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {result && (
          <div
            className={`${styles.feedback} ${
              result.correct ? styles.feedbackGood : styles.feedbackBad
            }`}
            role="status"
          >
            <strong>{result.correct ? "Correct." : "Not correct yet."}</strong>{" "}
            {(
              result.feedback ??
              result.attempt?.feedback ??
              result.explanation ??
              ""
            ).replace(/^Correct\.\s*|^Not correct yet\.\s*/, "")}
          </div>
        )}

        {alreadyPassed && !result && (
          <div className={`${styles.feedback} ${styles.feedbackGood}`}>
            You already passed this checkpoint. Revisit the question if you want extra practice.
          </div>
        )}

        {error && (
          <p className={styles.errorText} role="alert">
            {error}
          </p>
        )}

        <div className={styles.dialogActions}>
          {passed ? (
            <Button onClick={() => onClose(true)}>
              Continue video <ArrowRight size={16} />
            </Button>
          ) : isCoding ? (
            codingPassed ? null : (
              <Button variant="secondary" onClick={() => onClose(false)}>
                Keep watching
              </Button>
            )
          ) : result ? (
            <>
              <Button variant="secondary" onClick={retry}>
                <RotateCcw size={15} /> Try again
              </Button>
              <Button variant="secondary" onClick={() => onClose(false)}>
                Keep watching
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => void submit()} disabled={busy}>
                {busy ? "Checking…" : "Submit answer"}
              </Button>
              <Button variant="secondary" onClick={() => onClose(false)}>
                Skip for now
              </Button>
            </>
          )}
        </div>
        <p className={styles.completionNote}>
          Attempts are recorded. Required checkpoints gate lesson completion, not video playback.
        </p>
      </div>
    </div>
  );
}
