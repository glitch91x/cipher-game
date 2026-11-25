"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock3,
  TimerReset,
  Trophy,
} from "lucide-react";

import { PlayAgainButton } from "@/components/game/play-again-button";
import { LeaderboardTable } from "@/components/leaderboard/leaderboard-table";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { Panel, SectionLabel } from "@/components/ui/panel";
import type { LeaderboardEntry, PlayerProgress } from "@/lib/db-types";
import { formatDateUTC, formatDuration } from "@/lib/format";

const ease = [0.22, 1, 0.36, 1] as const;

export function ResultView({
  username,
  currentUserId,
  state,
  durationMs,
  bestDurationMs,
  rank,
  totalSolvers,
  completedAt,
  bestCompletedAt,
  progress,
  entries,
}: {
  username: string;
  currentUserId: string;
  state: "completed" | "expired";
  durationMs: number | null;
  bestDurationMs: number | null;
  rank: number | null;
  totalSolvers: number;
  completedAt: string | null;
  bestCompletedAt: string | null;
  progress: PlayerProgress;
  entries: LeaderboardEntry[];
}) {
  const reduceMotion = useReducedMotion();
  const completed = state === "completed";

  const stats = completed
    ? [
        { label: "This run", value: formatDuration(durationMs), icon: Clock3 },
        {
          label: "Personal best",
          value: formatDuration(bestDurationMs),
          icon: TimerReset,
        },
        {
          label: "Leaderboard",
          value: rank ? `#${rank}` : "—",
          hint: totalSolvers ? `of ${totalSolvers}` : undefined,
          icon: Trophy,
        },
      ]
    : [
        { label: "This run", value: "—", icon: Clock3 },
        {
          label: "Personal best",
          value: formatDuration(bestDurationMs),
          icon: TimerReset,
        },
        {
          label: "Leaderboard",
          value: rank ? `#${rank}` : "—",
          hint: totalSolvers ? `of ${totalSolvers}` : undefined,
          icon: Trophy,
        },
      ];

  return (
    <div className="mx-auto w-full max-w-[980px] px-5 pb-16 pt-10 sm:px-8 lg:pb-20 lg:pt-14">
      <motion.header
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease }}
      >
        <div className="flex items-center gap-3">
          <SectionLabel>Result / 03</SectionLabel>
          <span className="h-px w-8 bg-line-strong" aria-hidden="true" />
          <span className="text-[10px] uppercase tracking-[0.18em] text-faint">
            {completed ? "Verified completion" : "Session closed"}
          </span>
        </div>

        <div className="mt-7 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <span
              className={[
                "mt-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border",
                completed
                  ? "border-signal/30 bg-signal/10"
                  : "border-danger/25 bg-danger/10",
              ].join(" ")}
            >
              {completed ? (
                <Check className="h-5 w-5 text-signal" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-danger" aria-hidden="true" />
              )}
            </span>
            <div>
              <h1 className="text-[36px] font-medium leading-[1.06] tracking-[-0.04em] text-ink sm:text-[44px]">
                {completed ? "Archive closed." : "Time expired."}
              </h1>
              <p className="mt-2 text-[13px] leading-6 text-muted">
                {completed
                  ? `Well read, ${username}. Your completion is locked in and ranked below.`
                  : `${username}, the clock reached zero before a correct code was submitted.`}
              </p>
            </div>
          </div>

          <Badge tone={completed ? "signal" : "danger"} className="w-fit">
            {completed ? "Correct code" : "No submission"}
          </Badge>
        </div>
      </motion.header>

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.08, ease }}
        className="mt-9"
      >
        <Panel className="grid overflow-hidden sm:grid-cols-3">
          {stats.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className={[
                  "p-5 sm:p-6",
                  index < stats.length - 1 ? "border-b border-line/70 sm:border-b-0 sm:border-r" : "",
                ].join(" ")}
              >
                <div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.16em] text-faint">
                  <Icon className="h-3 w-3" aria-hidden="true" />
                  {stat.label}
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-mono text-[26px] tabular leading-none text-ink sm:text-[30px]">
                    {stat.value}
                  </span>
                  {"hint" in stat && stat.hint ? (
                    <span className="text-[10px] uppercase tracking-[0.12em] text-faint">
                      {stat.hint}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </Panel>
      </motion.div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[10px] uppercase tracking-[0.14em] text-faint">
        <span>
          {completed && completedAt
            ? `Completed ${formatDateUTC(completedAt)}`
            : "The correct code was not revealed."}
        </span>
        <span>
          {progress.played} / {progress.total} puzzles played · {progress.completed} completed
        </span>
      </div>

      {bestCompletedAt ? (
        <p className="mt-2 text-[10px] uppercase tracking-[0.14em] text-faint">
          Personal best secured {formatDateUTC(bestCompletedAt)}
        </p>
      ) : null}

      <motion.section
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.16, ease }}
        className="mt-12"
        aria-labelledby="leaderboard-preview-heading"
      >
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <SectionLabel>Leaderboard</SectionLabel>
            <h2
              id="leaderboard-preview-heading"
              className="mt-2 text-[20px] font-medium tracking-[-0.02em]"
            >
              Fastest verified reads.
            </h2>
          </div>
          <Link
            href="/leaderboard"
            className="flex items-center gap-1.5 text-[11px] text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            Full leaderboard
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <LeaderboardTable
          entries={entries}
          currentUserId={currentUserId}
          emptyMessage="No other archives have been closed yet."
        />
      </motion.section>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-start">
        <PlayAgainButton
          exhausted={progress.exhausted}
          total={progress.total}
        />
        <Link
          href="/leaderboard"
          className={buttonClassName({ size: "lg", variant: "secondary" })}
        >
          View full leaderboard
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link
          href="/rules"
          className={buttonClassName({ size: "lg", variant: "secondary" })}
        >
          Review the briefing
        </Link>
      </div>
    </div>
  );
}
