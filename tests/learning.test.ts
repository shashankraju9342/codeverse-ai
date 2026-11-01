import { describe, it, expect } from "vitest";
import { rankCourses } from "../lib/recommendations";
import {
  levelForXP,
  nextLevelXP,
  progressPercent,
  canManage,
  streakAfter,
  activityDay,
} from "../lib/learning";
describe("Learning domain", () => {
  it("recommendations match goals and exclude enrolled courses", () => {
    const courses = [
      { id: "web", skills: ["HTML"], level: "Beginner" },
      { id: "python", skills: ["Python"], level: "Beginner" },
      { id: "done", skills: ["Machine learning"], level: "Beginner" },
    ];
    expect(rankCourses(courses, ["AI"], "Beginner", ["done"]).map((c) => c.id)).toEqual([
      "python",
      "web",
    ]);
  });
  it("levels use stable quadratic thresholds", () => {
    expect(levelForXP(0)).toBe(1);
    expect(levelForXP(99)).toBe(1);
    expect(levelForXP(100)).toBe(2);
    expect(nextLevelXP(2)).toBe(400);
    expect(levelForXP(-5)).toBe(1);
  });
  it("progress is bounded and handles an empty curriculum", () => {
    expect(progressPercent(0, 0)).toBe(0);
    expect(progressPercent(1, 4)).toBe(25);
    expect(progressPercent(5, 4)).toBe(100);
  });
  it("only administrators can manage content", () => {
    for (const role of ["STUDENT", "INSTRUCTOR", "admin", ""]) expect(canManage(role)).toBe(false);
    expect(canManage("ADMIN")).toBe(true);
    expect(canManage("SUPER_ADMIN")).toBe(true);
  });
  it("streaks are idempotent per local day and reset after gaps", () => {
    expect(streakAfter("2026-10-07", 4, "2026-10-07")).toBe(4);
    expect(streakAfter("2026-10-06", 4, "2026-10-07")).toBe(5);
    expect(streakAfter("2026-10-04", 4, "2026-10-07")).toBe(1);
    expect(activityDay(new Date("2026-10-06T20:00:00Z"))).toBe("2026-10-07");
  });
});
