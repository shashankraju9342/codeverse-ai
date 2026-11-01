"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  LayoutDashboard,
  BookOpen,
  Library,
  Code2,
  FolderKanban,
  Orbit,
  Trophy,
  Award,
  MessageSquare,
  Sparkles,
  Settings,
  Shield,
  Search,
  Bell,
  Sun,
  Moon,
  Flame,
  Menu,
  X,
  LogOut,
  Route,
} from "lucide-react";
import { Brand } from "./brand";
import { authClient } from "@/lib/auth-client";
const links = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/my-learning", label: "My learning", icon: BookOpen },
  { href: "/courses", label: "Explore courses", icon: Library },
  { href: "/learning-paths", label: "Learning paths", icon: Route },
  { href: "/practice", label: "Coding playground", icon: Code2 },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/gate", label: "GATE command center", icon: Orbit },
  { href: "/achievements", label: "Achievements", icon: Trophy },
  { href: "/leaderboard", label: "Leaderboard", icon: Award },
  { href: "/certificates", label: "Certificates", icon: Award },
  { href: "/ai-tutor", label: "AI tutor", icon: MessageSquare },
  { href: "/notebooks", label: "AI Study Notebook", icon: BookOpen },
];
export function AppShell({
  children,
  user,
  searchItems,
}: {
  children: React.ReactNode;
  user: { name: string; role: string; streak: number; level: number } | null;
  searchItems: { label: string; type: string; href: string }[];
}) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [light, setLight] = useState(false);
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
  const toggleTheme = () => {
    const next = document.documentElement.dataset.theme !== "light";
    document.documentElement.dataset.theme = next ? "light" : "dark";
    localStorage.setItem("codeverse-theme", next ? "light" : "dark");
    setLight(next);
  };
  return (
    <div className="app-shell">
      <button
        className={`mobile-overlay ${open ? "open" : ""}`}
        aria-label="Close navigation"
        onClick={() => setOpen(false)}
      />
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <Brand />
        <div className="nav-label">Your workspace</div>
        <nav aria-label="Learning navigation">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className={`nav-item ${path === href || (href !== "/dashboard" && path.startsWith(href + "/")) ? "active" : ""}`}
            >
              <Icon />
              {label}
              {href === "/gate" && <span className="nav-count">CS</span>}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-promo">
            <div className="row">
              <Sparkles size={16} className="accent" />
              <strong>A little progress, daily.</strong>
            </div>
            <p>Build a learning habit that stays with you.</p>
            <Link href="/gate/study-plan" className="text-link" onClick={() => setOpen(false)}>
              Create your study plan
            </Link>
          </div>
          <Link
            className={`nav-item ${path === "/settings" ? "active" : ""}`}
            href="/settings"
            onClick={() => setOpen(false)}
          >
            <Settings />
            Settings
          </Link>
          {user && (user.role === "ADMIN" || user.role === "SUPER_ADMIN") && (
            <Link className="nav-item" href="/admin" onClick={() => setOpen(false)}>
              <Shield />
              Admin console
            </Link>
          )}
          <div className="sidebar-user">
            <div className="avatar">{user?.name.slice(0, 2).toUpperCase() ?? "CV"}</div>
            <div className="user-copy">
              <b>{user?.name ?? "Your learning journey"}</b>
              <small>{user ? `Level ${user.level} · Explorer` : "Sign in to save progress"}</small>
            </div>
            {user && (
              <button
                className="icon-button"
                aria-label="Sign out"
                onClick={async () => {
                  await authClient.signOut();
                  router.push("/sign-in");
                  router.refresh();
                }}
              >
                <LogOut size={15} />
              </button>
            )}
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="row">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setOpen(true)}
            >
              <Menu size={19} />
            </button>
            <button className="search-trigger" onClick={() => setSearchOpen(true)}>
              <Search size={17} />
              Search courses, topics, and more…<kbd>⌘ K</kbd>
            </button>
          </div>
          <div className="topbar-actions">
            {user ? (
              <>
                <span className="streak-chip">
                  <Flame size={16} />
                  {user.streak} day streak
                </span>
                <Link className="icon-button" href="/notifications" aria-label="Notifications">
                  <Bell size={17} />
                </Link>
              </>
            ) : (
              <Link className="button primary small" href="/sign-in">
                Sign in
              </Link>
            )}
            <button className="icon-button" onClick={toggleTheme} aria-label="Toggle color theme">
              {light ? <Moon size={17} /> : <Sun size={17} />}
            </button>
          </div>
        </header>
        <main id="main" className="workspace-main">
          {children}
        </main>
      </div>
      <Dialog.Root open={searchOpen} onOpenChange={setSearchOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="dialog-content">
            <div className="row between">
              <Dialog.Title>Search your universe</Dialog.Title>
              <Dialog.Close className="icon-button" aria-label="Close search">
                <X size={18} />
              </Dialog.Close>
            </div>
            <Dialog.Description className="muted tiny">
              Find a course, lesson, GATE subject or project.
            </Dialog.Description>
            <input
              aria-label="Search"
              placeholder="What do you want to learn?"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div style={{ marginTop: 15 }}>
              {searchItems
                .filter((x) => x.label.toLowerCase().includes(query.toLowerCase()))
                .slice(0, 12)
                .map((x) => (
                  <Link
                    className="search-result"
                    key={x.href}
                    href={x.href}
                    onClick={() => setSearchOpen(false)}
                  >
                    {x.label}
                    <small>{x.type}</small>
                  </Link>
                ))}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
