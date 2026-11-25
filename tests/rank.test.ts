import test from "node:test";
import assert from "node:assert/strict";

import { rankRows, type LeaderboardRow } from "../lib/rank.js";

function row(userId: string, durationMs: number, completedAt: string): LeaderboardRow {
  return {
    userId,
    username: userId,
    durationMs,
    completedAt,
  };
}

test("leaderboard ranks fastest completion first", () => {
  const ranked = rankRows([
    row("slow", 9_000, "2026-11-12T10:00:00.000Z"),
    row("fast", 3_000, "2026-11-12T10:01:00.000Z"),
    row("middle", 6_000, "2026-11-12T10:02:00.000Z"),
  ]);

  assert.deepEqual(
    ranked.map((entry) => [entry.userId, entry.rank]),
    [
      ["fast", 1],
      ["middle", 2],
      ["slow", 3],
    ]
  );
});

test("the earliest completion breaks an equal-duration tie", () => {
  const ranked = rankRows([
    row("later", 4_000, "2026-11-12T10:05:00.000Z"),
    row("earlier", 4_000, "2026-11-12T10:01:00.000Z"),
    row("next", 5_000, "2026-11-12T10:02:00.000Z"),
  ]);

  assert.deepEqual(
    ranked.map((entry) => [entry.userId, entry.rank]),
    [
      ["earlier", 1],
      ["later", 2],
      ["next", 3],
    ]
  );
});

test("ties are ordered by completion time and input is not mutated", () => {
  const rows = [
    row("later", 4_000, "2026-11-12T10:05:00.000Z"),
    row("earlier", 4_000, "2026-11-12T10:01:00.000Z"),
  ];
  const ranked = rankRows(rows);

  assert.deepEqual(
    ranked.map((entry) => entry.userId),
    ["earlier", "later"]
  );
  assert.equal(rows[0].userId, "later");
});

test("empty leaderboards remain empty", () => {
  assert.deepEqual(rankRows([]), []);
});
