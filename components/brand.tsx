import Link from "next/link";
import { Code2 } from "lucide-react";

export function Brand({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      className={`inline-flex items-center gap-2.5 font-bold tracking-tight text-lg md:text-xl group ${className}`}
      aria-label="Codeverse AI home"
    >
      <span className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-violet-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/25 group-hover:scale-105 transition-transform">
        <Code2 size={20} className="stroke-[2.5]" />
      </span>
      <span className="text-slate-900 dark:text-white flex items-center">
        CodeVerse
        <span className="text-[11px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 ml-1 tracking-wider">
          AI
        </span>
      </span>
    </Link>
  );
}
