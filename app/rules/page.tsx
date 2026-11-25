import { AppShell } from "@/components/layout/app-shell";
import { RulesContent } from "@/components/rules/rules-content";
import { requireProfile } from "@/lib/auth";
import { getGameDurationMinutes } from "@/lib/config";
import {
  getActiveSession,
  getLatestTerminalSession,
  getPlayerProgress,
} from "@/lib/game";
import { getPlayerRank } from "@/lib/leaderboard";

export const dynamic = "force-dynamic";

export default async function RulesPage() {
  const profile = await requireProfile();
  const [active, lastResult, progress, best, durationMinutes] = await Promise.all([
    getActiveSession(profile.id),
    getLatestTerminalSession(profile.id),
    getPlayerProgress(profile.id),
    getPlayerRank(profile.id),
    Promise.resolve(getGameDurationMinutes()),
  ]);

  const now = new Date().toISOString();

  return (
    <AppShell username={profile.username}>
      <RulesContent
        durationMinutes={durationMinutes}
        status={active?.status ?? null}
        expiresAt={active?.expires_at ?? null}
        serverNow={now}
        played={progress.played}
        completed={progress.completed}
        total={progress.total}
        exhausted={progress.exhausted}
        hasLastResult={Boolean(lastResult)}
        bestDurationMs={best?.durationMs ?? null}
      />
    </AppShell>
  );
}
