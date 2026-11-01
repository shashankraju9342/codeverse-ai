export type TimedAnswer = { createdAt: Date; correct: boolean; timeSeconds: number; marks: number };
export function performanceTrend(attempts: TimedAnswer[], now: Date) {
  const boundary = now.getTime() - 7 * 86400000;
  const start = boundary - 7 * 86400000;
  const summarize = (rows: TimedAnswer[]) => ({
    count: rows.length,
    accuracy: rows.length ? (100 * rows.filter((r) => r.correct).length) / rows.length : null,
    seconds: rows.length ? rows.reduce((s, r) => s + r.timeSeconds, 0) / rows.length : null,
  });
  const current = summarize(
    attempts.filter((a) => a.createdAt.getTime() >= boundary && a.createdAt <= now),
  );
  const previous = summarize(
    attempts.filter((a) => a.createdAt.getTime() >= start && a.createdAt.getTime() < boundary),
  );
  return {
    current,
    previous,
    accuracyDelta:
      current.accuracy !== null && previous.accuracy !== null
        ? Math.round(current.accuracy - previous.accuracy)
        : null,
    secondsDelta:
      current.seconds !== null && previous.seconds !== null
        ? Math.round(current.seconds - previous.seconds)
        : null,
  };
}
