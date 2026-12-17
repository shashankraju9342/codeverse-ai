"use client";
import { useEffect, useState } from "react";
import Link, { useLinkStatus } from "next/link";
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
  Menu,
  X,
  LogOut,
  Route,
} from "lucide-react";
import { Brand } from "./brand";
import { authClient } from "@/lib/auth-client";
const links = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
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
function NavPending() {
  const { pending } = useLinkStatus();
  return <span className="nav-pending" data-pending={pending || undefined} aria-hidden="true" />;
}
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
      if (e.key === "Escape") {
        setOpen(false);
        document
          .querySelectorAll(".nav-dropdown[open]")
          .forEach((menu) => menu.removeAttribute("open"));
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    const dismissMenus = (event: MouseEvent) => {
      document.querySelectorAll(".nav-dropdown[open]").forEach((menu) => {
        if (!menu.contains(event.target as Node)) menu.removeAttribute("open");
      });
    };
    window.addEventListener("keydown", listener);
    window.addEventListener("click", dismissMenus);
    return () => {
      window.removeEventListener("keydown", listener);
      window.removeEventListener("click", dismissMenus);
    };
  }, []);
  const toggleTheme = () => {
    const next = document.documentElement.dataset.theme !== "light";
    document.documentElement.dataset.theme = next ? "light" : "dark";
    localStorage.setItem("codeverse-theme", next ? "light" : "dark");
    setLight(next);
  };
  return (
    <div className="app-shell">
      <header className="game-header platform-header">
        <div className="row header-brand-group">
          <button
            className="icon-button mobile-menu"
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
          >
            <Menu size={20} />
          </button>
          <Brand />
        </div>
        <nav className="game-nav" aria-label="Main navigation">
          <details className="nav-dropdown">
            <summary>
              Courses <span aria-hidden="true">⌄</span>
            </summary>
            <div
              className="nav-dropdown-panel"
              onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}
            >
              <Link href="/courses">Explore courses</Link>
              <Link href="/my-learning">My learning</Link>
              <Link href="/learning-paths">Learning paths</Link>
              <Link href="/courses/roadmap">Course roadmap</Link>
            </div>
          </details>
          <Link href="/projects" aria-current={path.startsWith("/projects") ? "page" : undefined}>
            Projects
          </Link>
          <details className="nav-dropdown">
            <summary>
              Workspace <span aria-hidden="true">⌄</span>
            </summary>
            <div
              className="nav-dropdown-panel"
              onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}
            >
              {links
                .filter(
                  (link) =>
                    ![
                      "/dashboard",
                      "/courses",
                      "/my-learning",
                      "/learning-paths",
                      "/projects",
                    ].includes(link.href),
                )
                .map((link) => (
                  <Link key={link.href} href={link.href}>
                    {link.label}
                  </Link>
                ))}
              <Link href="/settings">Profile & settings</Link>
              {user && ["ADMIN", "SUPER_ADMIN"].includes(user.role) && (
                <Link href="/admin">Admin console</Link>
              )}
            </div>
          </details>
          <Link href="/pricing">Pricing</Link>
          <Link href="/contact">Contact Us</Link>
        </nav>
        <div className="header-actions">
          <button
            className="icon-button"
            aria-label="Search courses, topics, and more"
            onClick={() => setSearchOpen(true)}
          >
            <Search size={18} />
          </button>
          <button
            className="icon-button theme-toggle"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
          >
            {light ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          {user ? (
            <>
              <Link className="button primary header-dashboard" href="/dashboard">
                Dashboard
              </Link>
              <details className="nav-dropdown profile-dropdown">
                <summary aria-label="Account menu">
                  <span className="avatar">{user.name.slice(0, 2).toUpperCase()}</span>
                </summary>
                <div className="nav-dropdown-panel">
                  <strong className="account-menu-name">{user.name}</strong>
                  <Link href="/settings">Profile & settings</Link>
                  <Link href="/notifications">
                    Notifications <Bell size={14} />
                  </Link>
                  <Link href="/achievements">Achievements</Link>
                  <button
                    type="button"
                    onClick={async () => {
                      await authClient.signOut();
                      router.push("/sign-in");
                      router.refresh();
                    }}
                  >
                    Sign out <LogOut size={14} />
                  </button>
                </div>
              </details>
            </>
          ) : (
            <Link className="button primary" href="/sign-in">
              Sign in
            </Link>
          )}
        </div>
      </header>

      <button
        className={`mobile-overlay ${open ? "open" : ""}`}
        aria-label="Close navigation"
        onClick={() => setOpen(false)}
      />
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="All workspace destinations">
        <div className="row between">
          <Brand />
          <button
            className="icon-button"
            aria-label="Close navigation menu"
            onClick={() => setOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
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
              <NavPending />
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
          <button
            className="nav-item"
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
          >
            {light ? <Moon size={18} /> : <Sun size={18} />} Color theme
          </button>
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
