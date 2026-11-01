"use client";

import { useState } from "react";
import Link from "next/link";
import { Brand } from "./brand";
import { ArrowRight, Menu, X, Sun, Moon, Sparkles } from "lucide-react";

export function PublicHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleTheme = () => {
    const next = document.documentElement.dataset.theme !== "light";
    document.documentElement.dataset.theme = next ? "light" : "dark";
    localStorage.setItem("codeverse-theme", next ? "light" : "dark");
  };

  return (
    <header className="sticky top-0 z-50 w-full backdrop-blur-md bg-white/90 dark:bg-[#0b0f19]/90 border-b border-slate-200/80 dark:border-slate-800/80 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
        {/* Left: Brand */}
        <Brand />

        {/* Center: Desktop Navigation */}
        <nav
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          aria-label="Main navigation"
        >
          <Link
            href="/courses"
            className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            Courses
          </Link>
          <Link
            href="/projects"
            className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            Projects
          </Link>
          <Link
            href="/practice"
            className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            Playground
          </Link>
          <Link
            href="/gate"
            className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors flex items-center gap-1.5"
          >
            GATE Prep
            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
              CS
            </span>
          </Link>
          <Link
            href="/notebooks"
            className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors flex items-center gap-1 text-slate-700 dark:text-slate-200"
          >
            <Sparkles size={14} className="text-indigo-500" />
            AI Notebook
          </Link>
        </nav>

        {/* Right: Actions */}
        <div className="hidden md:flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Toggle theme"
          >
            <Sun size={18} className="hidden dark:block" />
            <Moon size={18} className="block dark:hidden" />
          </button>
          <Link
            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            href="/sign-in"
          >
            Sign in
          </Link>
          <Link
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-md shadow-indigo-500/20 transition-all hover:shadow-indigo-500/30 hover:-translate-y-0.5"
            href="/sign-up"
          >
            Get Started
            <ArrowRight size={15} />
          </Link>
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex md:hidden items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle theme"
          >
            <Sun size={18} className="hidden dark:block" />
            <Moon size={18} className="block dark:hidden" />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0b0f19]/95 backdrop-blur-md px-6 py-5 space-y-4 shadow-xl">
          <nav className="flex flex-col space-y-3 font-medium text-slate-700 dark:text-slate-200">
            <Link
              href="/courses"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1 hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Courses
            </Link>
            <Link
              href="/projects"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1 hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Projects
            </Link>
            <Link
              href="/practice"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1 hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Coding Playground
            </Link>
            <Link
              href="/gate"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center justify-between"
            >
              <span>GATE Preparation</span>
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-purple-500/10 text-purple-600">
                CS
              </span>
            </Link>
            <Link
              href="/notebooks"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1.5"
            >
              <Sparkles size={14} className="text-indigo-500" />
              <span>AI Study Notebook</span>
            </Link>
            <Link
              href="/learning-paths"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1 hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Learning Paths
            </Link>
          </nav>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2.5">
            <Link
              href="/sign-in"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full text-center py-2.5 text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Sign In
            </Link>
            <Link
              href="/sign-up"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full text-center py-2.5 text-sm font-semibold rounded-xl text-white bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md transition"
            >
              Get Started Free
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-[#070a12] transition-colors mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-4">
            <Brand />
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
              CodeVerse AI is an intelligent platform for code generation, interactive programming
              courses, hands-on projects, and grounded computer science learning.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <span className="text-xs px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 font-medium">
                Next-Gen AI Learning
              </span>
              <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-medium">
                GATE CS Verified
              </span>
            </div>
          </div>

          {/* Column 1: Learning */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Learning
            </h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400 font-medium">
              <li>
                <Link href="/courses" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  All Courses
                </Link>
              </li>
              <li>
                <Link href="/learning-paths" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Learning Paths
                </Link>
              </li>
              <li>
                <Link href="/projects" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Projects & Builds
                </Link>
              </li>
              <li>
                <Link href="/gate" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  GATE CS Prep
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Developer Tools */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              AI Tools
            </h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400 font-medium">
              <li>
                <Link href="/practice" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Coding Playground
                </Link>
              </li>
              <li>
                <Link href="/notebooks" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  AI Study Notebook
                </Link>
              </li>
              <li>
                <Link href="/ai-tutor" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  AI Tutor & Hints
                </Link>
              </li>
              <li>
                <Link href="/certificates" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Skill Certificates
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Platform & Legal */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Platform
            </h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400 font-medium">
              <li>
                <Link href="/about" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Pricing & Plans
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/cookie-policy" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Cookie Policy
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Contact Support
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p>© {new Date().getFullYear()} CodeVerse AI. All rights reserved.</p>
          <GateDisclaimer />
        </div>
      </div>
    </footer>
  );
}

export const GateDisclaimer = () => (
  <p className="text-[11px] text-slate-500 dark:text-slate-500 max-w-xl text-center sm:text-right">
    CodeVerse AI is an independent educational platform and is not affiliated with IITs or the
    official GATE organizing institutes.
  </p>
);
