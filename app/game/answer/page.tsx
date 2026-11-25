import { redirect } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { AnswerTerminal } from "@/components/game/answer-terminal";
import { requireProfile } from "@/lib/auth";
import { getActiveSessionState } from "@/lib/game";

export const dynamic = "force-dynamic";

export default async function AnswerPage() {
  const profile = await requireProfile();
  const state = await getActiveSessionState(profile.id);

  if (!state || state.remainingMs <= 0 || !state.session.expires_at) {
    redirect("/rules");
  }

  return (
    <AppShell username={profile.username}>
      <AnswerTerminal
        username={profile.username}
        expiresAt={state.session.expires_at}
        serverNow={state.serverNow}
        status={state.session.status}
        attempts={state.attempts}
      />
    </AppShell>
  );
}
