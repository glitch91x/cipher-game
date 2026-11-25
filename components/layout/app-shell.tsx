"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BookOpen,
  ChevronRight,
  LogOut,
  Menu,
  MessagesSquare,
  Trophy,
  X,
} from "lucide-react";

import { Wordmark } from "@/components/ui/wordmark";
import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";

const navItems = [
  { href: "/game", label: "Game", icon: MessagesSquare },
  { href: "/rules", label: "Rules", icon: BookOpen },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
] as const;

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/game") return pathname.startsWith("/game");
  return pathname === href;
}

function PlayerBlock({ username, compact = false }: { username: string; compact?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3", compact ? "px-1" : "rounded-xl border border-line/80 bg-elevated/40 p-3")}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-canvas font-mono text-[12px] text-muted">
        {initials(username)}
      </span>
      <div className="min-w-0">
        <p className="truncate text-[12.5px] font-medium text-ink">{username}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-faint">
          <span className="h-1 w-1 rounded-full bg-signal" aria-hidden="true" />
          Player
        </p>
      </div>
    </div>
  );
}

function NavList({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Game navigation" className="space-y-1">
      {navItems.map((item) => {
        const active = isActivePath(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex h-10 items-center gap-3 rounded-lg border px-3 text-[12.5px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
              active
                ? "border-line bg-elevated text-ink"
                : "border-transparent text-muted hover:bg-elevated/60 hover:text-ink"
            )}
          >
            <Icon
              className={cn(
                "h-[15px] w-[15px] shrink-0 transition-colors",
                active ? "text-ink" : "text-faint group-hover:text-muted"
              )}
              aria-hidden="true"
            />
            <span className="flex-1">{item.label}</span>
            {active ? (
              <span className="h-1 w-1 rounded-full bg-accent" aria-hidden="true" />
            ) : (
              <ChevronRight
                className="h-3 w-3 text-transparent transition-colors group-hover:text-faint"
                aria-hidden="true"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({
  username,
  children,
}: {
  username: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/");
    }
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line/80 bg-[#0b0b0d]/80 lg:flex">
        <div className="flex h-16 items-center border-b border-line/70 px-5">
          <Link
            href="/rules"
            className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            aria-label="CIPHER//60 home"
          >
            <Wordmark compact />
          </Link>
        </div>

        <div className="flex min-h-0 flex-1 flex-col px-3.5 py-5">
          <PlayerBlock username={username} />

          <div className="mt-7">
            <p className="mb-2 px-3 text-[9px] font-medium uppercase tracking-[0.22em] text-faint">
              Workspace
            </p>
            <NavList pathname={pathname} />
          </div>

          <div className="mt-auto space-y-4 pt-6">
            <button
              type="button"
              onClick={logout}
              disabled={loggingOut}
              className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[12.5px] text-muted transition-colors hover:bg-elevated hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-50"
            >
              <LogOut className="h-[15px] w-[15px] text-faint" aria-hidden="true" />
              {loggingOut ? "Signing out…" : "Log out"}
            </button>
            <p className="px-3 text-[9px] uppercase tracking-[0.18em] text-faint/70">
              CIPHER//60 · v1.0
            </p>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line/80 bg-canvas/95 px-4 lg:hidden">
        <Link
          href="/rules"
          className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          aria-label="CIPHER//60 home"
        >
          <Wordmark compact />
        </Link>
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-elevated font-mono text-[11px] text-muted">
            {initials(username)}
          </span>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation"
            aria-expanded={menuOpen}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-elevated text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="min-w-0">{children}</main>

      <AnimatePresence>
        {menuOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 bg-black/65"
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
              initial={reduceMotion ? false : { x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={reduceMotion ? undefined : { x: 24, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="absolute right-0 top-0 flex h-full w-[300px] max-w-[86vw] flex-col border-l border-line bg-surface shadow-lift"
            >
              <div className="flex h-14 items-center justify-between border-b border-line/80 px-4">
                <Wordmark compact />
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close navigation"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-elevated hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex min-h-0 flex-1 flex-col px-3.5 py-5">
                <PlayerBlock username={username} />
                <div className="mt-7">
                  <p className="mb-2 px-3 text-[9px] font-medium uppercase tracking-[0.22em] text-faint">
                    Workspace
                  </p>
                  <NavList pathname={pathname} onNavigate={() => setMenuOpen(false)} />
                </div>
                <div className="mt-auto">
                  <button
                    type="button"
                    onClick={logout}
                    disabled={loggingOut}
                    className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[12.5px] text-muted transition-colors hover:bg-elevated hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-50"
                  >
                    <LogOut className="h-[15px] w-[15px] text-faint" aria-hidden="true" />
                    {loggingOut ? "Signing out…" : "Log out"}
                  </button>
                  <p className="mt-4 px-3 text-[9px] uppercase tracking-[0.18em] text-faint/70">
                    CIPHER//60 · v1.0
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
