import Link from "next/link";
export default function NotFound() {
  return (
    <main id="main" className="empty">
      <h1>This page is outside our orbit.</h1>
      <p>The page may have moved or is unavailable.</p>
      <Link href="/dashboard" className="button primary">
        Go to dashboard
      </Link>
    </main>
  );
}
