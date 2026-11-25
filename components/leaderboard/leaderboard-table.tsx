"use client";

import { motion, useReducedMotion } from "framer-motion";

import { Badge } from "@/components/ui/badge";
import type { LeaderboardEntry } from "@/lib/db-types";
import { cn } from "@/lib/cn";
import { formatDateUTC, formatDuration } from "@/lib/format";

export function LeaderboardTable({
  entries,
  currentUserId,
  emptyMessage = "No archive has been closed yet.",
}: {
  entries: LeaderboardEntry[];
  currentUserId?: string;
  emptyMessage?: string;
}) {
  const reduceMotion = useReducedMotion();

  if (entries.length === 0) {
    return (
      <div className="rounded-xl border border-line bg-surface px-6 py-12 text-center">
        <p className="text-[13px] text-muted">{emptyMessage}</p>
        <p className="mt-2 text-[11px] text-faint">
          The first verified completion will appear here.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="hidden overflow-hidden rounded-xl border border-line bg-surface md:block">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Verified completion leaderboard</caption>
          <thead>
            <tr className="border-b border-line/80 bg-canvas/30">
              <th className="w-[76px] px-5 py-3 text-[9px] font-medium uppercase tracking-[0.18em] text-faint">
                Rank
              </th>
              <th className="px-4 py-3 text-[9px] font-medium uppercase tracking-[0.18em] text-faint">
                Player
              </th>
              <th className="w-[150px] px-4 py-3 text-[9px] font-medium uppercase tracking-[0.18em] text-faint">
                Time
              </th>
              <th className="w-[210px] px-5 py-3 text-right text-[9px] font-medium uppercase tracking-[0.18em] text-faint">
                Completed
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry, index) => {
              const isSelf = entry.userId === currentUserId;
              return (
                <motion.tr
                  key={`${entry.userId}-${entry.rank}`}
                  initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: Math.min(index * 0.018, 0.25) }}
                  className={cn(
                    "border-b border-line/60 transition-colors last:border-b-0",
                    isSelf ? "bg-accent/[0.06]" : "hover:bg-elevated/40"
                  )}
                >
                  <td className="px-5 py-3.5">
                    <span
                      className={cn(
                        "font-mono text-[12px]",
                        entry.rank === 1 ? "text-ink" : entry.rank <= 3 ? "text-ink" : "text-faint"
                      )}
                    >
                      #{entry.rank}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          "flex h-7 w-7 items-center justify-center rounded-full border font-mono text-[10px]",
                          isSelf
                            ? "border-accent/30 bg-accent/10 text-[#93B4F8]"
                            : "border-line bg-elevated text-muted"
                        )}
                        aria-hidden="true"
                      >
                        {entry.username.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="truncate text-[12.5px] text-ink">{entry.username}</span>
                      {isSelf ? <Badge tone="accent">You</Badge> : null}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="font-mono text-[12.5px] tabular text-ink">
                      {formatDuration(entry.durationMs)}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.04em] text-faint">
                      {formatDateUTC(entry.completedAt)}
                    </span>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 md:hidden">
        {entries.map((entry, index) => {
          const isSelf = entry.userId === currentUserId;
          return (
            <motion.div
              key={`${entry.userId}-${entry.rank}`}
              initial={reduceMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: Math.min(index * 0.018, 0.25) }}
              className={cn(
                "rounded-xl border p-4",
                isSelf ? "border-accent/25 bg-accent/[0.06]" : "border-line bg-surface"
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="font-mono text-[11px] text-faint">#{entry.rank}</span>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-elevated font-mono text-[10px] text-muted">
                    {entry.username.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="truncate text-[12.5px] text-ink">{entry.username}</span>
                  {isSelf ? <Badge tone="accent">You</Badge> : null}
                </div>
                <span className="font-mono text-[13px] tabular text-ink">
                  {formatDuration(entry.durationMs)}
                </span>
              </div>
              <p className="mt-2 pl-[26px] font-mono text-[9.5px] uppercase tracking-[0.06em] text-faint">
                {formatDateUTC(entry.completedAt)}
              </p>
            </motion.div>
          );
        })}
      </div>
    </>
  );
}
