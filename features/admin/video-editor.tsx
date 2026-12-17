"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/hooks/use-action";
import { formatVideoTime } from "@/lib/video/progress";
import { videoReferenceLabel } from "@/lib/video/providers";
import {
  CHECKPOINT_KINDS,
  VIDEO_PROVIDERS,
  type CheckpointKind,
  type VideoPlayback,
} from "@/lib/video/types";
import { VideoPlayer } from "@/features/learning/video-player";

type CaptionInput = { src: string; label: string; srclang: string; default: boolean };

type AdminCheckpoint = {
  id: string;
  timestampSeconds: number;
  kind: string;
  prompt: string;
  options: string[];
  correctOption: number | null;
  acceptedAnswers: string[];
  explanation: string;
  required: boolean;
  exerciseId: string | null;
  archived: boolean;
};

export type AdminVideoView = {
  id: string;
  provider: string;
  providerAssetId: string;
  title: string;
  description: string;
  durationSeconds: number | null;
  thumbnailUrl: string | null;
  captions: CaptionInput[];
  status: string;
  completionThreshold: number;
  required: boolean;
  active: boolean;
  progressCount: number;
  attemptCount: number;
  playback: VideoPlayback | null;
  unavailable: string | null;
  checkpoints: AdminCheckpoint[];
};

type ExerciseOption = { id: string; title: string; evaluationMode: string };

const providerName: Record<string, string> = {
  YOUTUBE: "YouTube",
  HOSTED: "Hosted video file or HLS",
  CLOUDFLARE_STREAM: "Cloudflare Stream",
};

const kindName: Record<string, string> = {
  MCQ: "Multiple choice",
  TRUE_FALSE: "True or false",
  SHORT_ANSWER: "Short answer",
  CODING: "Coding checkpoint",
  KNOWLEDGE_CHECK: "Knowledge check",
};

const emptyForm = {
  provider: "YOUTUBE",
  reference: "",
  title: "",
  description: "",
  durationSeconds: "",
  thumbnailUrl: "",
  completionThreshold: "90",
  required: true,
  active: true,
};

export function VideoEditor({
  lessonId,
  lessonTitle,
  initial,
  exercises,
}: {
  lessonId: string;
  lessonTitle: string;
  initial: AdminVideoView | null;
  exercises: ExerciseOption[];
}) {
  const router = useRouter();
  const [form, setForm] = useState(() =>
    initial
      ? {
          provider: initial.provider,
          reference: initial.providerAssetId,
          title: initial.title,
          description: initial.description,
          durationSeconds: initial.durationSeconds ? String(initial.durationSeconds) : "",
          thumbnailUrl: initial.thumbnailUrl ?? "",
          completionThreshold: String(initial.completionThreshold),
          required: initial.required,
          active: initial.active,
        }
      : { ...emptyForm, title: lessonTitle },
  );
  const [captions, setCaptions] = useState<CaptionInput[]>(initial?.captions ?? []);
  const [saved, setSaved] = useState<AdminVideoView | null>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const display = saved ?? initial;
  const checkpoints = (display?.checkpoints ?? []).filter((checkpoint) => !checkpoint.archived);

  function payload(confirmReset: boolean) {
    const duration = Number(form.durationSeconds);
    return {
      lessonId,
      provider: form.provider,
      reference: form.reference.trim(),
      title: form.title.trim(),
      description: form.description,
      durationSeconds:
        form.durationSeconds.trim() && Number.isFinite(duration) && duration > 0
          ? Math.round(duration)
          : null,
      thumbnailUrl: form.thumbnailUrl.trim() || null,
      captions: captions.map((caption) => ({
        src: caption.src.trim(),
        label: caption.label.trim(),
        srclang: caption.srclang.trim(),
        default: caption.default,
      })),
      completionThreshold: Number(form.completionThreshold) || 90,
      required: form.required,
      active: form.active,
      confirmReset,
    };
  }

  async function send(confirmReset: boolean) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await api<AdminVideoView & { videoId: string }>(
        "admin-video-save",
        payload(confirmReset),
      );
      setSaved(result);
      setMessage("Video saved.");
      router.refresh();
    } catch (reason) {
      const text = reason instanceof Error ? reason.message : "The video could not be saved.";
      if (!confirmReset && /confirm the reset/i.test(text)) {
        if (window.confirm(text)) {
          await send(true);
          return;
        }
      }
      setError(text);
    } finally {
      setBusy(false);
    }
  }

  async function removeVideo() {
    if (
      !window.confirm(
        "Hide this video from learners? Watch progress, checkpoint attempts and submissions are retained.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await api("admin-video-remove", { lessonId });
      setSaved((current) => (current ? { ...current, active: false } : current));
      setForm((current) => ({ ...current, active: false }));
      setMessage("Video hidden from learners. Save with “Visible to learners” to restore it.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The video could not be removed.");
    } finally {
      setBusy(false);
    }
  }

  function updateCaption(index: number, patch: Partial<CaptionInput>) {
    setCaptions((current) =>
      current.map((caption, position) =>
        position === index ? { ...caption, ...patch } : caption,
      ),
    );
  }

  return (
    <div className="stack" style={{ marginTop: 16 }}>
      <section className="card stack">
        <div className="row between wrap">
          <h3 style={{ margin: 0 }}>Lesson video</h3>
          {display && (
            <span className="tiny muted">
              {display.progressCount} learner progress record
              {display.progressCount === 1 ? "" : "s"} · {display.attemptCount} checkpoint attempt
              {display.attemptCount === 1 ? "" : "s"}
            </span>
          )}
        </div>
        {display && !display.active && (
          <p className="notice">
            This video is hidden from learners. Saved progress is kept. Tick “Visible to learners”
            and save to restore it.
          </p>
        )}
        <div className="grid grid-2">
          <label>
            Provider
            <select
              value={form.provider}
              onChange={(event) => setForm((current) => ({ ...current, provider: event.target.value }))}
            >
              {VIDEO_PROVIDERS.map((provider) => (
                <option key={provider} value={provider}>
                  {providerName[provider]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {videoReferenceLabel(form.provider as (typeof VIDEO_PROVIDERS)[number])}
            <input
              value={form.reference}
              onChange={(event) =>
                setForm((current) => ({ ...current, reference: event.target.value }))
              }
              placeholder={
                form.provider === "YOUTUBE"
                  ? "https://www.youtube.com/watch?v=…"
                  : form.provider === "CLOUDFLARE_STREAM"
                    ? "32-character video UID"
                    : "https://media.example.com/lesson.mp4"
              }
            />
          </label>
        </div>
        <label>
          Video title
          <input
            value={form.title}
            maxLength={200}
            onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
          />
        </label>
        <label>
          Description
          <textarea
            rows={3}
            maxLength={8000}
            value={form.description}
            onChange={(event) =>
              setForm((current) => ({ ...current, description: event.target.value }))
            }
          />
        </label>
        <div className="grid grid-3">
          <label>
            Duration in seconds (optional)
            <input
              type="number"
              min={1}
              max={86400}
              value={form.durationSeconds}
              onChange={(event) =>
                setForm((current) => ({ ...current, durationSeconds: event.target.value }))
              }
            />
          </label>
          <label>
            Completion threshold (%)
            <input
              type="number"
              min={1}
              max={100}
              value={form.completionThreshold}
              onChange={(event) =>
                setForm((current) => ({ ...current, completionThreshold: event.target.value }))
              }
            />
          </label>
          <label>
            Thumbnail URL (optional)
            <input
              value={form.thumbnailUrl}
              onChange={(event) =>
                setForm((current) => ({ ...current, thumbnailUrl: event.target.value }))
              }
              placeholder="https://…"
            />
          </label>
        </div>
        <div className="row wrap">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={form.required}
              onChange={(event) =>
                setForm((current) => ({ ...current, required: event.target.checked }))
              }
            />
            Video completion is required to finish the lesson
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) =>
                setForm((current) => ({ ...current, active: event.target.checked }))
              }
            />
            Visible to learners
          </label>
        </div>

        <details>
          <summary>Caption tracks ({captions.length}/12)</summary>
          <div className="stack" style={{ marginTop: 12 }}>
            {captions.map((caption, index) => (
              <div className="row wrap" key={index}>
                <input
                  aria-label={`Caption ${index + 1} source URL`}
                  placeholder="https://…/captions.vtt"
                  value={caption.src}
                  onChange={(event) => updateCaption(index, { src: event.target.value })}
                  style={{ flex: "2 1 220px" }}
                />
                <input
                  aria-label={`Caption ${index + 1} label`}
                  placeholder="English"
                  value={caption.label}
                  onChange={(event) => updateCaption(index, { label: event.target.value })}
                  style={{ flex: "1 1 110px" }}
                />
                <input
                  aria-label={`Caption ${index + 1} language`}
                  placeholder="en"
                  value={caption.srclang}
                  onChange={(event) => updateCaption(index, { srclang: event.target.value })}
                  style={{ width: 74 }}
                />
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={caption.default}
                    onChange={(event) => updateCaption(index, { default: event.target.checked })}
                  />
                  Default
                </label>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setCaptions((current) => current.filter((_, i) => i !== index))}
                >
                  Remove
                </Button>
              </div>
            ))}
            {captions.length < 12 && (
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setCaptions((current) => [
                      ...current,
                      { src: "", label: "", srclang: "en", default: current.length === 0 },
                    ])
                  }
                >
                  <Plus size={15} /> Add caption track
                </Button>
              </div>
            )}
            <p className="tiny muted">
              Caption files must be hosted on an allowlisted HTTPS origin. YouTube captions are
              managed in YouTube.
            </p>
          </div>
        </details>

        <div className="row wrap">
          <Button disabled={busy || !form.reference.trim() || !form.title.trim()} onClick={() => void send(false)}>
            {busy ? "Saving…" : display ? "Save video" : "Add video"}
          </Button>
          {display && (
            <>
              <Button variant="secondary" disabled={busy} onClick={() => setForm(emptyForm)}>
                Clear form
              </Button>
              <Button variant="secondary" disabled={busy} onClick={() => void removeVideo()}>
                Hide from learners
              </Button>
            </>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {message && <p className="notice">{message}</p>}
        <p className="tiny muted">
          Changing the video reference resets watch progress, checkpoints and attempts after
          confirmation. Metadata edits keep learner data.
        </p>
      </section>

      {display && (
        <section className="card stack">
          <h3 style={{ margin: 0 }}>Preview</h3>
          {display.unavailable ? (
            <p className="notice">{display.unavailable}</p>
          ) : (
            <VideoPlayer
              descriptor={{
                provider: display.provider as "YOUTUBE" | "HOSTED" | "CLOUDFLARE_STREAM",
                playback: display.playback,
                thumbnailUrl: display.thumbnailUrl,
                captions: display.captions,
                unavailable: display.unavailable,
              }}
              compact
            />
          )}
          <p className="tiny muted">
            Preview uses the saved reference. Save changes above before previewing a new video.
          </p>
        </section>
      )}

      {display && (
        <CheckpointEditor
          key={display.id}
          lessonId={lessonId}
          exercises={exercises}
          checkpoints={checkpoints}
          onChanged={(next) => {
            setSaved(next);
            setMessage("Checkpoint saved.");
            router.refresh();
          }}
          onArchived={(checkpointId) => {
            setSaved((current) =>
              current
                ? {
                    ...current,
                    checkpoints: current.checkpoints.map((checkpoint) =>
                      checkpoint.id === checkpointId
                        ? { ...checkpoint, archived: true }
                        : checkpoint,
                    ),
                  }
                : current,
            );
            setMessage("Checkpoint archived.");
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

type CheckpointForm = {
  kind: CheckpointKind;
  timestamp: string;
  prompt: string;
  explanation: string;
  required: boolean;
  options: string[];
  correctOption: number;
  acceptedAnswers: string;
  exerciseId: string;
  confirmReset: boolean;
};

const blankCheckpoint: CheckpointForm = {
  kind: "MCQ",
  timestamp: "0",
  prompt: "",
  explanation: "",
  required: false,
  options: ["", ""],
  correctOption: 0,
  acceptedAnswers: "",
  exerciseId: "",
  confirmReset: false,
};

function checkpointToForm(checkpoint: AdminCheckpoint): CheckpointForm {
  return {
    kind: checkpoint.kind as CheckpointKind,
    timestamp: String(checkpoint.timestampSeconds),
    prompt: checkpoint.prompt,
    explanation: checkpoint.explanation,
    required: checkpoint.required,
    options:
      checkpoint.kind === "MCQ" || checkpoint.kind === "KNOWLEDGE_CHECK"
        ? checkpoint.options.length
          ? checkpoint.options
          : ["", ""]
        : ["", ""],
    correctOption: checkpoint.correctOption ?? 0,
    acceptedAnswers: checkpoint.acceptedAnswers.join("\n"),
    exerciseId: checkpoint.exerciseId ?? "",
    confirmReset: false,
  };
}

function CheckpointEditor({
  lessonId,
  exercises,
  checkpoints,
  onChanged,
  onArchived,
}: {
  lessonId: string;
  exercises: ExerciseOption[];
  checkpoints: AdminCheckpoint[];
  onChanged: (video: AdminVideoView) => void;
  onArchived: (checkpointId: string) => void;
}) {
  const [form, setForm] = useState<CheckpointForm>(blankCheckpoint);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const usableExercises = exercises.filter(
    (exercise) => exercise.evaluationMode !== "INTERACTIVE",
  );

  function body(confirmReset: boolean) {
    const base = {
      lessonId,
      ...(editingId ? { checkpointId: editingId } : {}),
      timestampSeconds: Math.max(0, Math.round(Number(form.timestamp) || 0)),
      prompt: form.prompt.trim(),
      explanation: form.explanation,
      required: form.required,
      confirmReset,
    };
    if (form.kind === "MCQ" || form.kind === "KNOWLEDGE_CHECK")
      return {
        ...base,
        kind: form.kind,
        options: form.options.map((option) => option.trim()),
        correctOption: form.correctOption,
        acceptedAnswers: [],
        exerciseId: null,
      };
    if (form.kind === "TRUE_FALSE")
      return {
        ...base,
        kind: "TRUE_FALSE" as const,
        options: ["True", "False"],
        correctOption: form.correctOption === 1 ? 1 : 0,
        acceptedAnswers: [],
        exerciseId: null,
      };
    if (form.kind === "SHORT_ANSWER")
      return {
        ...base,
        kind: "SHORT_ANSWER" as const,
        options: [],
        correctOption: null,
        acceptedAnswers: form.acceptedAnswers
          .split("\n")
          .map((answer) => answer.trim())
          .filter(Boolean),
        exerciseId: null,
      };
    return {
      ...base,
      kind: "CODING" as const,
      options: [],
      correctOption: null,
      acceptedAnswers: [],
      exerciseId: form.exerciseId,
    };
  }

  async function send(confirmReset: boolean) {
    setBusy(true);
    setError("");
    try {
      const result = await api<AdminVideoView & { checkpointId: string }>(
        "admin-video-checkpoint-save",
        body(confirmReset),
      );
      setForm(blankCheckpoint);
      setEditingId(null);
      onChanged(result);
    } catch (reason) {
      const text =
        reason instanceof Error ? reason.message : "The checkpoint could not be saved.";
      if (!confirmReset && /confirm the reset/i.test(text)) {
        if (window.confirm(text)) {
          await send(true);
          return;
        }
      }
      setError(text);
    } finally {
      setBusy(false);
    }
  }

  async function remove(checkpointId: string) {
    if (!window.confirm("Archive this checkpoint? Existing attempts are retained.")) return;
    setBusy(true);
    setError("");
    try {
      await api("admin-video-checkpoint-remove", { lessonId, checkpointId });
      onArchived(checkpointId);
      if (editingId === checkpointId) {
        setEditingId(null);
        setForm(blankCheckpoint);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The checkpoint could not be removed.");
    } finally {
      setBusy(false);
    }
  }

  const isChoice = form.kind === "MCQ" || form.kind === "KNOWLEDGE_CHECK";

  return (
    <section className="card stack">
      <div className="row between wrap">
        <h3 style={{ margin: 0 }}>Checkpoints</h3>
        <span className="tiny muted">
          {checkpoints.length} active · pause the video at the timestamp shown to the learner
        </span>
      </div>
      {checkpoints.length > 0 ? (
        <div className="stack">
          {checkpoints.map((checkpoint) => (
            <div className="row between wrap" key={checkpoint.id}>
              <span className="tiny">
                <b>{formatVideoTime(checkpoint.timestampSeconds)}</b> ·{" "}
                {kindName[checkpoint.kind] ?? checkpoint.kind} · {checkpoint.prompt}
                {checkpoint.required ? " · required" : ""}
              </span>
              <span className="row">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditingId(checkpoint.id);
                    setForm(checkpointToForm(checkpoint));
                  }}
                >
                  <Pencil size={14} /> Edit
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => void remove(checkpoint.id)}
                >
                  <Trash2 size={14} /> Archive
                </Button>
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="tiny muted">No checkpoints yet. They are optional unless marked required.</p>
      )}

      <details open={Boolean(editingId)}>
        <summary>{editingId ? "Edit checkpoint" : "Add a checkpoint"}</summary>
        <div className="stack" style={{ marginTop: 14 }}>
          <div className="grid grid-3">
            <label>
              Type
              <select
                value={form.kind}
                onChange={(event) => {
                  const kind = event.target.value as CheckpointKind;
                  setForm((current) => ({
                    ...current,
                    kind,
                    correctOption: 0,
                    options: ["", ""],
                    acceptedAnswers: "",
                    exerciseId: "",
                  }));
                }}
              >
                {CHECKPOINT_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {kindName[kind]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Timestamp in seconds
              <input
                type="number"
                min={0}
                max={86400}
                value={form.timestamp}
                onChange={(event) =>
                  setForm((current) => ({ ...current, timestamp: event.target.value }))
                }
              />
              <span className="tiny muted">{formatVideoTime(Number(form.timestamp) || 0)}</span>
            </label>
            <label className="checkbox-label" style={{ alignSelf: "end" }}>
              <input
                type="checkbox"
                checked={form.required}
                onChange={(event) =>
                  setForm((current) => ({ ...current, required: event.target.checked }))
                }
              />
              Required to complete the lesson
            </label>
          </div>
          <label>
            Prompt
            <textarea
              rows={3}
              maxLength={4000}
              value={form.prompt}
              onChange={(event) =>
                setForm((current) => ({ ...current, prompt: event.target.value }))
              }
            />
          </label>

          {isChoice && (
            <div className="stack">
              <span className="tiny muted">Options (2–8). Select the correct one.</span>
              {form.options.map((option, index) => (
                <div className="row" key={index}>
                  <input
                    type="radio"
                    name="video-correct-option"
                    checked={form.correctOption === index}
                    onChange={() =>
                      setForm((current) => ({ ...current, correctOption: index }))
                    }
                    aria-label={`Option ${index + 1} is correct`}
                  />
                  <input
                    value={option}
                    maxLength={500}
                    placeholder={`Option ${index + 1}`}
                    aria-label={`Option ${index + 1}`}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        options: current.options.map((item, position) =>
                          position === index ? event.target.value : item,
                        ),
                      }))
                    }
                    style={{ flex: 1 }}
                  />
                  {form.options.length > 2 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          options: current.options.filter((_, position) => position !== index),
                          correctOption:
                            current.correctOption >= index && current.correctOption > 0
                              ? current.correctOption - 1
                              : current.correctOption,
                        }))
                      }
                    >
                      Remove
                    </Button>
                  )}
                </div>
              ))}
              {form.options.length < 8 && (
                <div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setForm((current) => ({ ...current, options: [...current.options, ""] }))
                    }
                  >
                    <Plus size={15} /> Add option
                  </Button>
                </div>
              )}
            </div>
          )}

          {form.kind === "TRUE_FALSE" && (
            <label>
              Correct answer
              <select
                value={form.correctOption}
                onChange={(event) =>
                  setForm((current) => ({ ...current, correctOption: Number(event.target.value) }))
                }
              >
                <option value={0}>True</option>
                <option value={1}>False</option>
              </select>
            </label>
          )}

          {form.kind === "SHORT_ANSWER" && (
            <label>
              Accepted answers (one per line, case-insensitive)
              <textarea
                rows={4}
                value={form.acceptedAnswers}
                onChange={(event) =>
                  setForm((current) => ({ ...current, acceptedAnswers: event.target.value }))
                }
              />
            </label>
          )}

          {form.kind === "CODING" && (
            <label>
              Linked coding exercise
              <select
                value={form.exerciseId}
                onChange={(event) =>
                  setForm((current) => ({ ...current, exerciseId: event.target.value }))
                }
              >
                <option value="">Choose an exercise from this lesson</option>
                {usableExercises.map((exercise) => (
                  <option key={exercise.id} value={exercise.id}>
                    {exercise.title}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label>
            Explanation shown after an attempt
            <textarea
              rows={3}
              maxLength={8000}
              value={form.explanation}
              onChange={(event) =>
                setForm((current) => ({ ...current, explanation: event.target.value }))
              }
            />
          </label>

          <div className="row wrap">
            <Button
              disabled={
                busy ||
                !form.prompt.trim() ||
                (form.kind === "CODING" && !form.exerciseId) ||
                (isChoice && form.options.some((option) => !option.trim())) ||
                (form.kind === "SHORT_ANSWER" && !form.acceptedAnswers.trim())
              }
              onClick={() => void send(false)}
            >
              {busy ? "Saving…" : editingId ? "Save checkpoint" : "Add checkpoint"}
            </Button>
            {editingId && (
              <Button
                variant="secondary"
                onClick={() => {
                  setEditingId(null);
                  setForm(blankCheckpoint);
                }}
              >
                Cancel edit
              </Button>
            )}
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <p className="tiny muted">
            Changing an answer key with existing attempts requires confirmation and deletes those
            attempts. Checkpoints pause playback; skipping one does not unlock lesson completion
            when it is required.
          </p>
        </div>
      </details>
    </section>
  );
}
