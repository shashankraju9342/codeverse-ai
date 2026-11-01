import Link from "next/link";
import { Brand } from "./brand";
export function PublicHeader() {
  return (
    <header className="public-header">
      <Brand />
      <nav aria-label="Main navigation">
        <Link href="/courses">Explore courses</Link>
        <Link href="/learning-paths">Learning paths</Link>
        <Link href="/gate">GATE prep</Link>
        <Link href="/projects">Projects</Link>
      </nav>
      <div className="row">
        <Link className="button ghost" href="/sign-in">
          Sign in
        </Link>
        <Link className="button primary" href="/sign-up">
          Start learning
        </Link>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <Brand />
          <p className="tiny muted" style={{ margin: "12px 0 0" }}>
            Learn. Practice. Build. Compete. Master.
          </p>
        </div>
        <nav aria-label="Footer">
          <Link href="/about">About</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/cookie-policy">Cookies</Link>
          <Link href="/contact">Contact</Link>
        </nav>
      </div>
    </footer>
  );
}
export const GateDisclaimer = () => (
  <p className="disclaimer">
    Codeverse AI is an independent educational platform and is not affiliated with IITs or the
    official GATE organizing institutes unless such affiliation is explicitly established.
  </p>
);
