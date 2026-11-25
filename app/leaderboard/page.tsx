import Link from "next/link";
import { ArrowRight, Trophy } from "lucide-react";

import { AppShell } from "@/components/layout/app-shell";
import { PlayAgainButton } from "@/components/game/play-again-button";
import { LeaderboardTable } from "@/components/leaderboard/leaderboard-table";
import { buttonClassName } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/panel";
import { requireProfile } from "@/lib/auth";
import { formatDuration } from "@/lib/format";
import { getActiveSession, getPlayerProgress } from "@/lib/game";
import { getLeaderboard, getPlayerRank } from "@/lib/leaderboard";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const profile = await requireProfile();
  const [leaderboard, active, progress, ownRank] = await Promise.all([
    getLeaderboard(100),
    getActiveSession(profile.id),
    getPlayerProgress(profile.id),
    getPlayerRank(profile.id),
  ]);

  const fastest = leaderboard.entries[0]?.durationMs ?? null;

  return (
    <AppShell username={profile.username}>
      <div className="mx-auto w-full max-w-[980px] px-5 pb-16 pt-10 sm:px-8 lg:pb-20 lg:pt-14">
        <header className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <div className="flex items-center gap-3">
              <SectionLabel>Standings / 04</SectionLabel>
              <span className="h-px w-8 bg-line-strong" aria-hidden="true" />
              <span className="text-[10px] uppercase tracking-[0.18em] text-faint">
                Best verified completion per player
              </span>
            </div>
            <h1 className="mt-5 text-[38px] font-medium leading-[1.06] tracking-[-0.04em] text-ink sm:text-[46px]">
              Leaderboard
            </h1>
            <p className="mt-3 max-w-[520px] text-[13px] leading-6 text-muted">
              Each player's fastest server-recorded completion is ranked here.
              Only a correct six-digit code earns a place on the board.
            </p>
          </div>
          <Trophy className="mt-2 hidden h-6 w-6 text-faint sm:block" aria-hidden="true" />
        </header>

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-[9px] uppercase tracking-[0.16em] text-faint">Solvers</p>
            <p className="mt-2 font-mono text-[22px] text-ink">{leaderboard.totalSolvers}</p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-[9px] uppercase tracking-[0.16em] text-faint">Fastest</p>
            <p className="mt-2 font-mono text-[22px] text-ink">
              {fastest == null ? "—" : formatDuration(fastest)}
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-[9px] uppercase tracking-[0.16em] text-faint">Your position</p>
            <p className="mt-2 font-mono text-[22px] text-ink">
              {ownRank ? `#${ownRank.rank}` : "—"}
            </p>
            <p className="mt-1 text-[10px] text-faint">
              {ownRank ? `Best ${formatDuration(ownRank.durationMs)}` : "No verified run yet"}
            </p>
          </div>
        </div>

        <div className="mt-8">
          <LeaderboardTable
            entries={leaderboard.entries}
            currentUserId={profile.id}
            emptyMessage="No archive has been closed yet. The board is waiting for its first verified read."
          />
        </div>

        {ownRank && ownRank.rank > leaderboard.entries.length ? (
          <p className="mt-4 text-[11px] text-faint">
            Your best completion is ranked <span className="text-muted">#{ownRank.rank}</span>.
          </p>
        ) : null}

        <p className="mt-4 text-[10px] uppercase tracking-[0.14em] text-faint">
          {progress.played} / {progress.total} puzzles played · {progress.completed} completed
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-start">
          {active ? (
            <Link href="/game" className={buttonClassName({ size: "lg" })}>
              Resume game
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <PlayAgainButton exhausted={progress.exhausted} total={progress.total} />
          )}
          <Link
            href="/rules"
            className={buttonClassName({ size: "lg", variant: "secondary" })}
          >
            Read the briefing
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
