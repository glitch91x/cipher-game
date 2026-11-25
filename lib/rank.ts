import type { LeaderboardEntry } from "./db-types";

export type LeaderboardRow = Omit<LeaderboardEntry, "rank">;

/**
 * Best-time ranking. Lowest duration ranks first; the earlier verified
 * completion breaks an equal-duration tie, so every position is distinct.
 */
export function rankRows(rows: LeaderboardRow[]): LeaderboardEntry[] {
  const sorted = [...rows].sort((a, b) => {
    if (a.durationMs !== b.durationMs) return a.durationMs - b.durationMs;
    return Date.parse(a.completedAt) - Date.parse(b.completedAt);
  });

  return sorted.map((row, index) => ({ ...row, rank: index + 1 }));
}
