import Link from "next/link";
import { Brand } from "./brand";
export function PublicHeader() {
  return (
    <header className="public-header">
      <Brand />
      <nav aria-label="Main navigation" className="game-nav">
        <details className="nav-dropdown">
          <summary>
            Courses <span aria-hidden="true">⌄</span>
          </summary>
          <div className="nav-dropdown-panel">
            <Link href="/courses">Explore courses</Link>
            <Link href="/learning-paths">Learning paths</Link>
            <Link href="/gate">GATE preparation</Link>
          </div>
        </details>
        <Link href="/projects">Projects</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href="/contact">Contact Us</Link>
      </nav>
      <div className="row">
        <Link className="button ghost" href="/sign-in">
          Sign in
        </Link>
        <Link className="button primary" href="/sign-up">
          Start learning
        </Link>
        <details className="public-mobile-nav nav-dropdown">
          <summary aria-label="Open navigation">☰</summary>
          <nav className="nav-dropdown-panel" aria-label="Mobile navigation">
            <Link href="/courses">Courses</Link>
            <Link href="/learning-paths">Learning paths</Link>
            <Link href="/projects">Projects</Link>
            <Link href="/gate">GATE preparation</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/contact">Contact Us</Link>
            <Link href="/sign-in">Sign in</Link>
          </nav>
        </details>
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
