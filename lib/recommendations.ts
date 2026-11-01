const goalSkills: Record<string, string[]> = {
  Coding: ["Python", "DSA"],
  AI: ["Machine learning", "Python"],
  "Web Development": ["HTML", "CSS", "JavaScript", "SQL"],
  "Data Science": ["SQL", "Python", "Machine learning"],
  Cloud: ["Git", "Docker", "CI/CD"],
  Cybersecurity: ["Security", "Authentication"],
  GATE: ["GATE CS", "Operating systems", "DSA", "SQL"],
  Placements: ["DSA", "Algorithms", "Python"],
};
export function rankCourses<T extends { id: string; skills: string[]; level: string }>(
  courses: T[],
  goals: string[],
  experience: string,
  excluded: string[],
) {
  const wanted = new Set(goals.flatMap((g) => goalSkills[g] ?? []));
  return courses
    .filter((c) => !excluded.includes(c.id))
    .map((c) => ({
      course: c,
      score: c.skills.filter((s) => wanted.has(s)).length * 3 + (c.level === experience ? 2 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .map((r) => r.course);
}
