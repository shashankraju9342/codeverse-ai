"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Code2, ListChecks, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/hooks/use-action";
import { requestId } from "@/lib/request-id";
import { formatVideoTime } from "@/lib/video/progress";
import type {
  LessonVideoState,
  PublicCheckpoint,
  VideoGate,
  VideoProgressView,
} from "@/lib/video/types";
import { Playground } from "./playground";
import { VideoPlayer, type VideoPlayerHandle } from "./video-player";
import { CheckpointDialog, verifyCodingCheckpoint } from "./video-checkpoints";
import styles from "./video.module.css";

export type VideoWorkspaceExercise = {
  id: string;
  title: string;
  language: string;
  statement: string;
  starterCode: string;
  evaluationMode: string;
  lessonId: string;
  submissions: { source: string; answer: string; status: string; feedback: string }[];
};

type SaveState = "idle" | "saving" | "saved" | "error";

function computeGate(
  video: NonNullable<LessonVideoState["video"]>,
  progress: VideoProgressView | null,
  checkpoints: PublicCheckpoint[],
): VideoGate {
  const required = checkpoints.filter((checkpoint) => checkpoint.required);
  const passedRequired = required.filter((checkpoint) => checkpoint.passed).length;
  const videoComplete = Boolean(progress?.completed);
  const checkpointsComplete = passedRequired === required.length;
  const ready = (!video.required || videoComplete) && checkpointsComplete;
  const percent = progress?.percent ?? 0;
  const messages: string[] = [];
  if (video.required && !videoComplete)
    messages.push(`Watch at least ${video.completionThreshold}% of the video (currently ${percent}%).`);
  if (!checkpointsComplete)
    messages.push(
      `Pass ${required.length - passedRequired} required checkpoint${
        required.length - passedRequired === 1 ? "" : "s"
      }.`,
    );
  return {
    ready,
    required: video.required,
    videoComplete,
    checkpointsComplete,
    requiredCheckpoints: required.length,
    passedRequiredCheckpoints: passedRequired,
    threshold: video.completionThreshold,
    percent,
    message: ready
      ? null
      : messages.join(" ") || "Finish the lesson requirements to mark this lesson complete.",
  };
}

export function VideoLesson({
  lessonId,
  initial,
  lessonCompleted,
  showCompletion,
  exercises = [],
}: {
  lessonId: string;
  initial: LessonVideoState;
  lessonCompleted: boolean;
  showCompletion: boolean;
  exercises?: VideoWorkspaceExercise[];
}) {
  const router = useRouter();
  const video = initial.video;
  const playerRef = useRef<VideoPlayerHandle>(null);
  const checkpointsRef = useRef<PublicCheckpoint[]>(video?.checkpoints ?? []);
  const lastTimeRef = useRef(initial.progress?.positionSeconds ?? 0);
  const autoOpened = useRef(new Set<string>());
  const lastSaveAt = useRef(0);
  const saveSequence = useRef(0);
  const playedRef = useRef(false);
  const saveStateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [progress, setProgress] = useState<VideoProgressView | null>(initial.progress);
  const [checkpoints, setCheckpoints] = useState<PublicCheckpoint[]>(video?.checkpoints ?? []);
  const [activeCheckpointId, setActiveCheckpointId] = useState<string | null>(null);
  const [workspaceExerciseId, setWorkspaceExerciseId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"video" | "code">("video");
  const [exercisePassed, setExercisePassed] = useState<Set<string>>(
    () =>
      new Set(
        exercises
          .filter((exercise) => exercise.submissions[0]?.status === "PASSED")
          .map((exercise) => exercise.id),
      ),
  );
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [completed, setCompleted] = useState(lessonCompleted);
  const [completing, setCompleting] = useState(false);
  const [completionError, setCompletionError] = useState("");

  useEffect(() => {
    checkpointsRef.current = checkpoints;
  }, [checkpoints]);

  useEffect(
    () => () => {
      if (saveStateTimer.current) clearTimeout(saveStateTimer.current);
    },
    [],
  );

  const gate = useMemo(
    () => (video ? computeGate(video, progress, checkpoints) : null),
    [video, progress, checkpoints],
  );

  const saveProgress = useCallback(
    (force = false, creditElapsed = false) => {
      const player = playerRef.current;
      if (!player) return;
      const now = Date.now();
      if (!force && now - lastSaveAt.current < 10000) return;
      const position = player.currentTime();
      const total = player.duration();
      if (!Number.isFinite(position) || position < 0) return;
      lastSaveAt.current = now;
      const sequence = ++saveSequence.current;
      setSaveState("saving");
      if (saveStateTimer.current) clearTimeout(saveStateTimer.current);
      fetch(`/api/learning/video/${encodeURIComponent(lessonId)}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          positionSeconds: Math.max(0, position),
          durationSeconds: Number.isFinite(total) && total > 0 ? total : null,
          // A pause event still represents elapsed playback since the previous
          // save; report it as playing so the final segment is credited.
          playing: creditElapsed || player.isPlaying(),
          playbackRate: player.playbackRate(),
          eventId: requestId(),
        }),
        keepalive: force,
      })
        .then(async (response) => {
          const json = await response.json().catch(() => null);
          if (!response.ok) throw new Error(json?.error ?? "Progress could not be saved.");
          if (sequence !== saveSequence.current) return;
          if (json?.data) setProgress(json.data as VideoProgressView);
          setSaveState("saved");
          saveStateTimer.current = setTimeout(() => setSaveState("idle"), 1800);
        })
        .catch(() => {
          if (sequence === saveSequence.current) setSaveState("error");
        });
    },
    [lessonId],
  );

  useEffect(() => {
    const onPageHide = () => saveProgress(true);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") saveProgress(true);
    };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [saveProgress]);

  const markPassed = useCallback((checkpointId: string) => {
    setCheckpoints((current) =>
      current.map((checkpoint) =>
        checkpoint.id === checkpointId
          ? { ...checkpoint, passed: true, attempts: checkpoint.attempts + 1 }
          : checkpoint,
      ),
    );
  }, []);

  const onTime = useCallback(
    (current: number, _duration: number, playing: boolean) => {
      const previous = lastTimeRef.current;
      lastTimeRef.current = current;
      if (!playing || current <= previous || current - previous > 3) return;
      const next = checkpointsRef.current.find(
        (checkpoint) =>
          !checkpoint.passed &&
          !autoOpened.current.has(checkpoint.id) &&
          checkpoint.timestampSeconds >= previous &&
          checkpoint.timestampSeconds <= current + 0.35,
      );
      if (next) {
        autoOpened.current.add(next.id);
        playerRef.current?.pause();
        setActiveCheckpointId(next.id);
      }
      saveProgress();
    },
    [saveProgress],
  );

  const onPlayingChange = useCallback(
    (playing: boolean) => {
      // The pause event follows continuous playback and should credit the final
      // segment; later saves (page hide, periodic) report the real state.
      const creditElapsed = !playing && playedRef.current;
      playedRef.current = playing;
      // Save on the first play too so credited time has a server-side baseline.
      saveProgress(true, creditElapsed);
    },
    [saveProgress],
  );

  function openCheckpoint(checkpointId: string) {
    playerRef.current?.pause();
    setActiveCheckpointId(checkpointId);
  }

  function closeCheckpoint(resume: boolean) {
    setActiveCheckpointId(null);
    if (resume) playerRef.current?.play();
  }

  function openWorkspace(exerciseId: string) {
    if (!exercises.some((exercise) => exercise.id === exerciseId)) {
      setMessage("The linked coding exercise is not available on this lesson.");
      return;
    }
    playerRef.current?.pause();
    setActiveCheckpointId(null);
    setWorkspaceExerciseId(exerciseId);
    setMobileTab("code");
  }

  async function verifyCoding(checkpoint: PublicCheckpoint) {
    if (verifyingId) return;
    setVerifyingId(checkpoint.id);
    setMessage("");
    try {
      const result = await verifyCodingCheckpoint(lessonId, checkpoint.id);
      if (result.correct) {
        markPassed(checkpoint.id);
        setMessage("Coding checkpoint verified.");
      } else {
        setMessage(result.feedback || "The linked exercise has not passed yet.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The checkpoint could not be verified.");
    } finally {
      setVerifyingId(null);
    }
  }

  async function completeLesson() {
    if (completing || completed) return;
    setCompleting(true);
    setCompletionError("");
    try {
      await api("complete-lesson", { lessonId });
      setCompleted(true);
      router.refresh();
    } catch (error) {
      setCompletionError(
        error instanceof Error ? error.message : "The lesson could not be completed yet.",
      );
    } finally {
      setCompleting(false);
    }
  }

  if (!video) return null;

  const activeCheckpoint = checkpoints.find((checkpoint) => checkpoint.id === activeCheckpointId) ?? null;
  const workspaceExercise = exercises.find((exercise) => exercise.id === workspaceExerciseId) ?? null;
  const savedPosition = initial.progress?.positionSeconds ?? 0;
  const duration = video.durationSeconds ?? progress?.durationSeconds ?? null;
  const showResume =
    !progress?.completed && savedPosition >= 5 && (!duration || savedPosition < duration - 10);
  const codingPassedFor = (checkpoint: PublicCheckpoint) =>
    Boolean(checkpoint.exerciseId && exercisePassed.has(checkpoint.exerciseId));

  return (
    <>
      {workspaceExercise && (
        <div className={styles.mobileTabs} role="tablist" aria-label="Lesson workspace">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "video"}
            className={`${styles.mobileTab} ${mobileTab === "video" ? styles.mobileTabActive : ""}`}
            onClick={() => setMobileTab("video")}
          >
            Video
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "code"}
            className={`${styles.mobileTab} ${mobileTab === "code" ? styles.mobileTabActive : ""}`}
            onClick={() => setMobileTab("code")}
          >
            Code
          </button>
        </div>
      )}

      <div className={styles.lessonShell} data-workspace={Boolean(workspaceExercise)}>
        <div
          className={`${styles.videoColumn} ${
            workspaceExercise && mobileTab === "code" ? styles.hideMobile : ""
          }`}
        >
          <VideoPlayer
            ref={playerRef}
            descriptor={{
              provider: video.provider,
              playback: video.playback,
              thumbnailUrl: video.thumbnailUrl,
              captions: video.captions,
              unavailable: video.unavailable,
            }}
            initialPosition={savedPosition}
            initialDuration={video.durationSeconds}
            checkpoints={checkpoints}
            onTime={onTime}
            onPlayingChange={onPlayingChange}
            onEnded={() => saveProgress(true)}
            onCheckpointClick={openCheckpoint}
          />

          <div className={styles.videoMeta}>
            <span>
              <strong>{progress?.percent ?? 0}%</strong> watched
            </span>
            <span>
              Completion threshold <strong>{video.completionThreshold}%</strong>
            </span>
            {duration ? <span>Duration <strong>{formatVideoTime(duration)}</strong></span> : null}
            {showResume ? (
              <span className={styles.resumePill}>
                <PlayCircle size={13} aria-hidden="true" /> Resumes at{" "}
                {formatVideoTime(savedPosition)}
              </span>
            ) : null}
            <span aria-live="polite" className={styles.checkpointStatus}>
              {saveState === "saving"
                ? "Saving progress…"
                : saveState === "saved"
                  ? "Progress saved"
                  : saveState === "error"
                    ? "Progress not saved; keep watching and it will retry."
                    : ""}
            </span>
          </div>
          <div
            className={styles.progressBar}
            role="progressbar"
            aria-label="Video completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress?.percent ?? 0}
          >
            <span className={styles.progressFill} style={{ width: `${progress?.percent ?? 0}%` }} />
          </div>

          <div>
            <h2 className={styles.videoTitle}>{video.title}</h2>
            {video.description && <p className={styles.videoDescription}>{video.description}</p>}
          </div>

          {checkpoints.length > 0 && (
            <section aria-label="Video checkpoints">
              <div className="row between wrap" style={{ marginBottom: 8 }}>
                <h3 style={{ margin: 0, fontSize: "0.95rem" }}>
                  <ListChecks size={16} aria-hidden="true" /> Checkpoints
                </h3>
                <span className={styles.checkpointStatus}>
                  {gate?.passedRequiredCheckpoints ?? 0}/{gate?.requiredCheckpoints ?? 0} required passed
                </span>
              </div>
              <ul className={styles.checkpointList}>
                {checkpoints.map((checkpoint) => {
                  const needsCode =
                    checkpoint.kind === "CODING" &&
                    !checkpoint.passed &&
                    codingPassedFor(checkpoint);
                  return (
                    <li
                      key={checkpoint.id}
                      className={`${styles.checkpointItem} ${
                        checkpoint.passed ? styles.checkpointItemPassed : ""
                      }`}
                    >
                      <span className={styles.checkpointTimestamp}>
                        {formatVideoTime(checkpoint.timestampSeconds)}
                      </span>
                      <span className={styles.checkpointPrompt} title={checkpoint.prompt}>
                        {checkpoint.prompt}
                      </span>
                      {checkpoint.kind === "CODING" && (
                        <Code2 size={14} aria-label="Coding checkpoint" />
                      )}
                      <span
                        className={`${styles.checkpointStatus} ${
                          checkpoint.passed ? styles.checkpointStatusPassed : ""
                        }`}
                      >
                        {checkpoint.passed
                          ? "Passed"
                          : checkpoint.required
                            ? "Required"
                            : "Optional"}
                      </span>
                      {needsCode ? (
                        <>
                          <button
                            type="button"
                            className={styles.checkpointOpen}
                            disabled={verifyingId === checkpoint.id}
                            onClick={() => void verifyCoding(checkpoint)}
                          >
                            {verifyingId === checkpoint.id ? "Verifying…" : "Verify"}
                          </button>
                          <button
                            type="button"
                            className={styles.checkpointOpen}
                            onClick={() =>
                              checkpoint.exerciseId && openWorkspace(checkpoint.exerciseId)
                            }
                          >
                            Code
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className={styles.checkpointOpen}
                          onClick={() => {
                            if (checkpoint.kind === "CODING" && checkpoint.exerciseId)
                              openWorkspace(checkpoint.exerciseId);
                            else openCheckpoint(checkpoint.id);
                          }}
                        >
                          {checkpoint.passed ? "Review" : checkpoint.kind === "CODING" ? "Code" : "Answer"}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {message && (
            <p role="status" className="notice">
              {message}
            </p>
          )}

          <div className={styles.completionCard}>
            <h3>
              {completed ? (
                <>
                  <CheckCircle2 size={16} aria-hidden="true" /> Lesson complete
                </>
              ) : (
                "Finish this lesson"
              )}
            </h3>
            {completed ? (
              <p className={styles.gateMessage}>
                Your completion and video progress are saved. Review the video any time without
                losing credit.
              </p>
            ) : (
              <>
                <ul className={styles.gateList}>
                  {video.required && (
                    <li>
                      Watch {video.completionThreshold}% of the video — {progress?.percent ?? 0}%
                      watched
                      {progress?.completed ? " (done)" : ""}.
                    </li>
                  )}
                  {gate && gate.requiredCheckpoints > 0 && (
                    <li>
                      Pass {gate.requiredCheckpoints} required checkpoint
                      {gate.requiredCheckpoints === 1 ? "" : "s"} —{" "}
                      {gate.passedRequiredCheckpoints} passed.
                    </li>
                  )}
                  <li>Submit any required lesson exercises and quizzes.</li>
                </ul>
                {gate?.message && <p className={styles.gateMessage}>{gate.message}</p>}
                {showCompletion ? (
                  <div className={styles.completionRow}>
                    <Button
                      onClick={() => void completeLesson()}
                      disabled={!gate?.ready || completing || completed}
                    >
                      {completing ? "Saving…" : completed ? "Completed" : "Mark complete · 25 XP"}
                    </Button>
                    {!gate?.ready && (
                      <span className={styles.completionNote}>
                        The button unlocks when the requirements above are met.
                      </span>
                    )}
                  </div>
                ) : (
                  <p className={styles.completionNote}>
                    Complete the lesson quiz to finish this lesson. Video progress and checkpoints
                    are still checked.
                  </p>
                )}
                {completionError && (
                  <p className={styles.errorText} role="alert">
                    {completionError}
                  </p>
                )}
                <p className={styles.completionNote}>
                  Playback position saves every ten seconds, on pause and when you leave the page.
                  Replaying after completion keeps your credit.
                </p>
              </>
            )}
          </div>
        </div>

        {workspaceExercise && (
          <div
            className={`${styles.codeColumn} ${
              mobileTab === "video" ? styles.hideMobile : ""
            }`}
            id="video-workspace"
          >
            <div className={styles.workspaceHeader}>
              <h3>Coding workspace</h3>
              <button
                type="button"
                className={styles.workspaceClose}
                onClick={() => {
                  setWorkspaceExerciseId(null);
                  setMobileTab("video");
                }}
              >
                Close code
              </button>
            </div>
            <p className={styles.workspaceHint}>
              {workspaceExercise.title}. A passing submission unlocks the linked coding checkpoint.
              Local runs do not award course credit.
            </p>
            <Playground
              embedded
              authenticated
              exercise={{
                id: workspaceExercise.id,
                title: workspaceExercise.title,
                language: workspaceExercise.language,
                statement: workspaceExercise.statement,
                starterCode: workspaceExercise.starterCode,
                evaluationMode: workspaceExercise.evaluationMode,
                lessonId: workspaceExercise.lessonId,
                submissions: workspaceExercise.submissions,
              }}
              onSubmission={(result) => {
                if (result.status === "PASSED")
                  setExercisePassed((current) => {
                    const next = new Set(current);
                    next.add(workspaceExercise.id);
                    return next;
                  });
              }}
            />
          </div>
        )}
      </div>

      {activeCheckpoint && (
        <CheckpointDialog
          key={activeCheckpoint.id}
          checkpoint={activeCheckpoint}
          lessonId={lessonId}
          codingPassed={codingPassedFor(activeCheckpoint)}
          onClose={closeCheckpoint}
          onPassed={markPassed}
          onOpenWorkspace={openWorkspace}
        />
      )}
    </>
  );
}
