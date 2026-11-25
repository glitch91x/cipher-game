import { redirect } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { ResultView } from "@/components/result/result-view";
import { requireProfile } from "@/lib/auth";
import { getResultSnapshot } from "@/lib/game";
import { getLeaderboard } from "@/lib/leaderboard";

export const dynamic = "force-dynamic";

export default async function ResultPage() {
  const profile = await requireProfile();
  const [result, leaderboard] = await Promise.all([
    getResultSnapshot(profile.id),
    getLeaderboard(10),
  ]);

  if (!result) redirect("/rules");
  if (result.state === "active") redirect("/game");

  return (
    <AppShell username={profile.username}>
      <ResultView
        username={profile.username}
        currentUserId={profile.id}
        state={result.state}
        durationMs={result.durationMs}
        bestDurationMs={result.bestDurationMs}
        rank={result.rank}
        totalSolvers={result.totalSolvers}
        completedAt={result.session.completed_at}
        bestCompletedAt={result.bestCompletedAt}
        progress={result.progress}
        entries={leaderboard.entries}
      />
    </AppShell>
  );
}
