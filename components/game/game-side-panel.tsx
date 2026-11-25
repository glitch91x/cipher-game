"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Clock3,
  CornerDownLeft,
  Hash,
  KeyRound,
  ListChecks,
  MessageSquare,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/panel";
import type { GameStatus } from "@/lib/db-types";
import { cn } from "@/lib/cn";

import { SessionProgress } from "./session-progress";
import { Timer } from "./timer";

function MetaRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line/60 py-2.5 last:border-b-0">
      <dt className="text-[10px] uppercase tracking-[0.14em] text-faint">{label}</dt>
      <dd className={cn("text-[12px] text-ink", mono && "font-mono")}>{value}</dd>
    </div>
  );
}

export function GameSidePanel({
  keywords,
  expiresAt,
  startedAt,
  serverNow,
  status,
  attempts,
  messageCount,
  played,
  total,
}: {
  keywords: [string, string];
  expiresAt: string;
  startedAt: string;
  serverNow: string;
  status: GameStatus;
  attempts: number;
  messageCount: number;
  played: number;
  total: number;
}) {
  const router = useRouter();
  const [expired, setExpired] = useState(false);

  const handleExpired = useCallback(() => setExpired(true), []);
  const closed = expired || status === "expired" || status === "completed";

  useEffect(() => {
    if (closed) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, button, a, [contenteditable='true']")) return;
      event.preventDefault();
      router.push("/game/answer");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closed, router]);

  function openAnswer() {
    if (closed) return;
    router.push("/game/answer");
  }

  function viewResult() {
    router.push("/result");
  }

  return (
    <>
      {/* Mobile / tablet: a compact, sticky control bar above the conversation. */}
      <div className="sticky top-14 z-30 border-b border-line/80 bg-canvas/95 px-4 py-3 xl:hidden">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div>
              <p className="text-[8px] uppercase tracking-[0.16em] text-faint">Remaining</p>
              <Timer
                expiresAt={expiresAt}
                serverNow={serverNow}
                status={status}
                size="sm"
                showStatus={false}
                onExpired={handleExpired}
                className="mt-0.5"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge tone={closed ? "danger" : "neutral"} className="hidden sm:inline-flex">
              <ListChecks className="h-3 w-3" aria-hidden="true" />
              {attempts} tries
            </Badge>
            {closed ? (
              <Button size="sm" onClick={viewResult}>
                View result
              </Button>
            ) : (
              <Button size="sm" onClick={openAnswer}>
                Ready
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="flex items-center gap-1 text-[8px] uppercase tracking-[0.16em] text-faint">
            <KeyRound className="h-2.5 w-2.5" aria-hidden="true" />
            Find
          </span>
          {keywords.map((keyword) => (
            <span
              key={keyword}
              className="rounded-md border border-line bg-elevated px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-ink"
            >
              {keyword}
            </span>
          ))}
          <span className="ml-auto text-[8px] uppercase tracking-[0.14em] text-faint">
            3× each
          </span>
        </div>
      </div>

      {/* Desktop rail: cards scroll independently; the CTA stays pinned. */}
      <div className="hidden h-full min-h-0 flex-col xl:flex">
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 scroll-slim">
          <section className="rounded-xl border border-line bg-surface p-4 shadow-panel hairline-top">
            <div className="flex items-center justify-between gap-3">
              <SectionLabel>Countdown</SectionLabel>
              <Clock3 className="h-3.5 w-3.5 text-faint" aria-hidden="true" />
            </div>
            <div className="mt-3">
              <Timer
                expiresAt={expiresAt}
                serverNow={serverNow}
                status={status}
                size="lg"
                onExpired={handleExpired}
              />
            </div>
            <SessionProgress
              startedAt={startedAt}
              expiresAt={expiresAt}
              serverNow={serverNow}
              className="mt-4"
            />
          </section>

          <section className="rounded-xl border border-line bg-surface p-4 shadow-panel hairline-top">
            <div className="flex items-center justify-between gap-3">
              <SectionLabel>Target keywords</SectionLabel>
              <KeyRound className="h-3.5 w-3.5 text-faint" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-[10px] leading-4 text-faint">
              Each word appears three times. Find all six messages.
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-2">
              {keywords.map((keyword) => (
                <li
                  key={keyword}
                  className="flex min-w-0 items-center justify-center gap-1.5 rounded-lg border border-line bg-canvas/50 px-2 py-2"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  <span className="truncate font-mono text-[11px] uppercase tracking-[0.06em] text-ink">
                    {keyword}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-line bg-surface p-4 shadow-panel hairline-top">
            <SectionLabel>Assignment</SectionLabel>
            <dl className="mt-1">
              <MetaRow label="Messages" value={String(messageCount).padStart(2, "0")} mono />
              <MetaRow label="Attempts" value={String(attempts).padStart(2, "0")} mono />
              <MetaRow label="Played" value={`${String(played).padStart(2, "0")} / ${total}`} mono />
            </dl>
          </section>

          <div className="flex items-center justify-between border-t border-line/70 pt-3 text-[9px] uppercase tracking-[0.14em] text-faint">
            <span className="flex items-center gap-1.5">
              <MessageSquare className="h-3 w-3" aria-hidden="true" />
              {messageCount} messages
            </span>
            <span className="flex items-center gap-1.5">
              <Hash className="h-3 w-3" aria-hidden="true" />
              6 digits
            </span>
          </div>
        </div>

        <div className="shrink-0 space-y-2.5 border-t border-line/80 bg-canvas p-4">
          {closed ? (
            <Button size="lg" fullWidth onClick={viewResult}>
              View result
            </Button>
          ) : (
            <Button size="lg" fullWidth onClick={openAnswer}>
              Ready
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
          <p className="flex items-center justify-center gap-1.5 text-[9.5px] uppercase tracking-[0.14em] text-faint">
            <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
            or press Enter
          </p>

          <Link
            href="/rules"
            className="flex h-9 items-center justify-center gap-2 rounded-lg border border-line bg-elevated/40 text-[11px] text-muted transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Instructions
          </Link>
        </div>
      </div>
    </>
  );
}
