export const XP = {
  LESSON: 25,
  QUIZ: 40,
  PERFECT: 20,
  COURSE: 200,
  GATE_CORRECT: 15,
  TEST: 75,
  PROJECT: 150,
} as const;
export const levelForXP = (xp: number) => Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1;
export const nextLevelXP = (level: number) => level * level * 100;
export const progressPercent = (complete: number, total: number) =>
  total ? Math.min(100, Math.round((complete / total) * 100)) : 0;
export const canManage = (role: string) => role === "ADMIN" || role === "SUPER_ADMIN";
export function streakAfter(previous: string | null, streak: number, day: string) {
  if (previous === day) return streak;
  const yesterday = new Date(day + "T00:00:00Z");
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return previous === yesterday.toISOString().slice(0, 10) ? streak + 1 : 1;
}
export const activityDay = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
