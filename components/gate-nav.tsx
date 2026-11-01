import Link from "next/link";
export function GateNav({ active }: { active: string }) {
  return (
    <nav className="tabs" aria-label="GATE navigation">
      {[
        ["/gate", "Overview"],
        ["/gate/pyq", "Question bank"],
        ["/gate/smart-practice", "Smart practice"],
        ["/gate/mock-tests", "Practice tests"],
        ["/gate/mistakes", "Mistake book"],
        ["/gate/bookmarks", "Bookmarks"],
        ["/gate/revision", "Revision"],
        ["/gate/study-plan", "Study plan"],
        ["/gate/analytics", "Analytics"],
      ].map(([href, label]) => (
        <Link className={active === href ? "active" : ""} href={href} key={href}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
