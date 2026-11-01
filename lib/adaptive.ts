import { adaptivePriority } from "./gate";
export type Candidate = {
  id: string;
  topicId: string;
  mastery?: number;
  due: boolean;
  wrong: boolean;
  recent: boolean;
  unseen: boolean;
};
export function selectAdaptive<T extends Candidate>(pool: T[], count: number) {
  const selected: (T & { reason: string })[] = [];
  const used = new Set<string>();
  const groups: [number, (q: T) => boolean, string][] = [
    [0.4, (q) => q.mastery !== undefined && q.mastery < 65, "Strengthen a weak topic"],
    [0.25, (q) => q.wrong, "Revisit an unresolved mistake"],
    [0.2, (q) => q.due, "Your revision is due"],
    [0.15, (q) => q.unseen, "Explore an unattempted question"],
  ];
  const target = Math.min(Math.max(1, Math.floor(count)), pool.length);
  const pick = (filter: (q: T) => boolean, quota: number, reason: string) => {
    for (let i = 0; i < quota && selected.length < target; i++) {
      const candidates = pool.filter((q) => !used.has(q.id) && filter(q));
      const priority = (q: T) =>
        adaptivePriority(q.mastery, q.due, q.recent, q.wrong) -
        selected.filter((s) => s.topicId === q.topicId).length * 25;
      candidates.sort((a, b) => priority(b) - priority(a) || a.id.localeCompare(b.id));
      const q = candidates[0];
      if (!q) break;
      used.add(q.id);
      selected.push({ ...q, reason });
    }
  };
  for (const [weight, filter, reason] of groups) pick(filter, Math.floor(target * weight), reason);
  pick(() => true, target - selected.length, "Balanced practice from your available questions");
  return selected;
}
