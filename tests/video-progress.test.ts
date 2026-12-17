import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  formatVideoTime,
  initialProgress,
  nextProgress,
  resumePosition,
  safeDuration,
} from "../lib/video/progress";

const start = new Date("2026-01-01T00:00:00.000Z");
const threshold = 90;

function heartbeat(
  previous: ReturnType<typeof initialProgress>,
  positionSeconds: number,
  seconds: number,
  options: { playing?: boolean; rate?: number; duration?: number | null } = {},
) {
  return nextProgress(
    previous,
    {
      positionSeconds,
      durationSeconds: options.duration ?? 100,
      playing: options.playing ?? true,
      playbackRate: options.rate ?? 1,
      eventId: randomUUID(),
    },
    new Date(start.getTime() + seconds * 1000),
    threshold,
    100,
  );
}

describe("video progress", () => {
  it("credits plausible forward playback and reaches completion only at the threshold", () => {
    let progress = initialProgress(start);
    for (let second = 10; second <= 80; second += 10) {
      progress = heartbeat(progress, second, second);
    }
    expect(progress.percent).toBe(80);
    expect(progress.completed).toBe(false);
    expect(progress.watchedSeconds).toBe(80);

    progress = heartbeat(progress, 90, 90);
    expect(progress.percent).toBe(90);
    expect(progress.completed).toBe(true);
    expect(progress.completedAt).toEqual(new Date(start.getTime() + 90000));
  });

  it("does not credit a seek to the end", () => {
    let progress = heartbeat(initialProgress(start), 10, 10);
    progress = heartbeat(progress, 100, 12);
    expect(progress.creditedSeconds).toBe(0);
    expect(progress.watchedSeconds).toBe(10);
    expect(progress.percent).toBe(10);
    expect(progress.maxPositionSeconds).toBe(100);
    expect(progress.completed).toBe(false);
  });

  it("does not credit paused time or a duplicate event", () => {
    const first = heartbeat(initialProgress(start), 10, 10);
    const paused = heartbeat(first, 10, 20, { playing: false });
    expect(paused.watchedSeconds).toBe(first.watchedSeconds);
    const event = {
      positionSeconds: 20,
      durationSeconds: 100,
      playing: true,
      playbackRate: 1,
      eventId: randomUUID(),
    };
    const once = nextProgress(first, event, new Date(start.getTime() + 20000), threshold, 100);
    const twice = nextProgress(
      once,
      { ...event, positionSeconds: 30 },
      new Date(start.getTime() + 30000),
      threshold,
      100,
    );
    expect(twice.duplicate).toBe(true);
    expect(twice.watchedSeconds).toBe(once.watchedSeconds);
  });

  it("credits at double speed without exceeding the duration", () => {
    const progress = heartbeat(initialProgress(start), 20, 10, { rate: 2 });
    expect(progress.creditedSeconds).toBe(20);
    expect(progress.watchedSeconds).toBe(20);
    expect(progress.percent).toBe(20);
  });

  it("never exceeds a known duration and rounds safely", () => {
    let progress = heartbeat(initialProgress(start), 9.6, 10);
    progress = heartbeat(progress, 100, 120, { rate: 2 });
    expect(progress.watchedSeconds).toBeLessThanOrEqual(100);
    expect(progress.percent).toBeLessThanOrEqual(100);
    expect(safeDuration(0)).toBeNull();
    expect(safeDuration(90 * 60 * 60)).toBeNull();
    expect(safeDuration(100.4)).toBe(100);
  });

  it("formats times and resumes only when useful", () => {
    expect(formatVideoTime(0)).toBe("0:00");
    expect(formatVideoTime(65)).toBe("1:05");
    expect(formatVideoTime(3661)).toBe("1:01:01");
    expect(resumePosition(2, 100)).toBe(0);
    expect(resumePosition(42.8, 100)).toBe(42);
    expect(resumePosition(95, 100)).toBe(0);
  });
});
