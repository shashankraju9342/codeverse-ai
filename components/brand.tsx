import Link from "next/link";
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Codeverse AI home">
      <span className="brand-mark">
        <svg
          viewBox="0 0 32 32"
          width="36"
          height="36"
          aria-hidden="true"
          shapeRendering="crispEdges"
        >
          <path fill="currentColor" d="M3 8h26v19H3zM7 4h18v4H7z" />
          <path fill="#09090b" d="M6 11h20v12H6z" />
          <path fill="#ffcc00" d="M9 14h3v3H9zm3 3h3v3h-3zm5 3h6v2h-6zM7 27h18v3H7z" />
          <path fill="#8be5a1" d="M26 2h3v3h-3zM29 5h3v3h-3z" />
        </svg>
      </span>
      <span>
        CodeVerse<span>AI</span>
      </span>
    </Link>
  );
}
