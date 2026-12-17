export type ProgressSnapshot = {
  positionSeconds: number;
  durationSeconds: number | null;
  watchedSeconds: number;
  maxPositionSeconds: number;
  percent: number;
  completed: boolean;
  completedAt: Date | null;
  lastPlayedAt: Date | null;
  lastEventAt: Date;
  lastEventId: string | null;
};

export type ProgressInput = {
  positionSeconds: number;
  durationSeconds: number | null;
  playing: boolean;
  playbackRate: number;
  eventId: string;
};

const MAX_DURATION = 24 * 60 * 60;
const MAX_HEARTBEAT_SECONDS = 30;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function safeSeconds(value: number, max = MAX_DURATION) {
  if (!Number.isFinite(value)) return 0;
  return Math.round(clamp(value, 0, max));
}

export function safeDuration(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded >= 1 && rounded <= MAX_DURATION ? rounded : null;
}

/**
 * Credits only time that can plausibly have elapsed since the previous heartbeat.
 * A large position jump is treated as a seek and earns nothing until playback
 * continues normally. This is deliberately conservative; it prevents a single
 * "seek to the end" request from completing a video.
 */
export function nextProgress(
  previous: ProgressSnapshot,
  input: ProgressInput,
  now: Date,
  completionThreshold: number,
  knownDuration?: number | null,
): ProgressSnapshot & { creditedSeconds: number; duplicate: boolean } {
  if (previous.lastEventId && previous.lastEventId === input.eventId)
    return { ...previous, creditedSeconds: 0, duplicate: true };

  const duration =
    safeDuration(knownDuration) ??
    safeDuration(previous.durationSeconds) ??
    safeDuration(input.durationSeconds);
  const position = safeSeconds(input.positionSeconds, duration ?? MAX_DURATION);
  const elapsed = clamp(
    Math.max(0, (now.getTime() - previous.lastEventAt.getTime()) / 1000),
    0,
    MAX_HEARTBEAT_SECONDS,
  );
  const rate = clamp(Number.isFinite(input.playbackRate) ? input.playbackRate : 1, 0.25, 2);
  const expected = elapsed * rate;
  const tolerance = Math.max(2, expected * 0.25);
  const delta = position - previous.positionSeconds;
  const creditedSeconds =
    input.playing && delta > 0 && delta <= expected + tolerance ? Math.round(delta) : 0;
  const watchedSeconds = duration
    ? Math.min(duration, previous.watchedSeconds + creditedSeconds)
    : previous.watchedSeconds + creditedSeconds;
  const maxPositionSeconds = Math.max(previous.maxPositionSeconds, position);
  const percent = duration
    ? clamp(Math.floor((watchedSeconds / duration) * 100), 0, 100)
    : 0;
  const threshold = clamp(Math.round(completionThreshold), 1, 100);
  const completedNow =
    duration !== null &&
    percent >= threshold &&
    maxPositionSeconds >= Math.max(1, Math.floor(duration * 0.5));
  const completedAt = previous.completedAt ?? (completedNow ? now : null);

  return {
    positionSeconds: position,
    durationSeconds: duration,
    watchedSeconds,
    maxPositionSeconds,
    percent,
    completed: Boolean(completedAt),
    completedAt,
    lastPlayedAt: input.playing ? now : previous.lastPlayedAt,
    lastEventAt: now,
    lastEventId: input.eventId,
    creditedSeconds,
    duplicate: false,
  };
}

export function initialProgress(now = new Date()): ProgressSnapshot {
  return {
    positionSeconds: 0,
    durationSeconds: null,
    watchedSeconds: 0,
    maxPositionSeconds: 0,
    percent: 0,
    completed: false,
    completedAt: null,
    lastPlayedAt: null,
    lastEventAt: now,
    lastEventId: null,
  };
}

export function resumePosition(positionSeconds: number, durationSeconds: number | null) {
  if (!Number.isFinite(positionSeconds) || positionSeconds < 5) return 0;
  if (durationSeconds && positionSeconds > durationSeconds - 10) return 0;
  return Math.floor(positionSeconds);
}

export function formatVideoTime(seconds: number | null | undefined) {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const rest = whole % 60;
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`
    : `${minutes}:${String(rest).padStart(2, "0")}`;
}
