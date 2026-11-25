import "server-only";

import { LEADERBOARD_LIMIT } from "./constants";
import type { LeaderboardEntry, PlayerBest } from "./db-types";
import { rankRows, type LeaderboardRow } from "./rank";
import { getAdminClient } from "./supabase/admin";

type BestTimeRow = {
  user_id: string;
  username: string;
  duration_ms: number;
  completed_at: string;
};

async function loadBestRows(): Promise<BestTimeRow[]> {
  const { data, error } = await getAdminClient().rpc("get_player_best_times");

  if (error) {
    throw new Error(`Could not load the leaderboard: ${error.message}`);
  }

  return (data ?? []) as BestTimeRow[];
}

function toLeaderboardRows(rows: BestTimeRow[]): LeaderboardRow[] {
  return rows.map((row) => ({
    userId: row.user_id,
    username: row.username,
    durationMs: row.duration_ms,
    completedAt: row.completed_at,
  }));
}

export async function getLeaderboard(limit = LEADERBOARD_LIMIT): Promise<{
  entries: LeaderboardEntry[];
  totalSolvers: number;
}> {
  const rows = await loadBestRows();
  if (rows.length === 0) return { entries: [], totalSolvers: 0 };

  const ranked = rankRows(toLeaderboardRows(rows));
  return {
    entries: ranked.slice(0, limit),
    totalSolvers: ranked.length,
  };
}

export async function getPlayerRank(userId: string): Promise<PlayerBest | null> {
  const rows = await loadBestRows();
  if (rows.length === 0) return null;

  const ranked = rankRows(toLeaderboardRows(rows));
  const entry = ranked.find((row) => row.userId === userId);
  if (!entry) return null;

  return {
    rank: entry.rank,
    totalSolvers: ranked.length,
    durationMs: entry.durationMs,
    completedAt: entry.completedAt,
  };
}
