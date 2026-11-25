import { redirect } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { ChatArchive } from "@/components/game/chat-archive";
import { GameSidePanel } from "@/components/game/game-side-panel";
import { archiveDateLabel, buildArchive } from "@/lib/archive";
import { requireProfile } from "@/lib/auth";
import { getActiveGameSnapshot } from "@/lib/game";

export const dynamic = "force-dynamic";

export default async function GamePage() {
  const profile = await requireProfile();
  const snapshot = await getActiveGameSnapshot(profile.id);

  if (!snapshot || snapshot.remainingMs <= 0) redirect("/rules");

  const { session } = snapshot;
  if (!session.expires_at || !session.started_at) redirect("/rules");

  const messages = buildArchive(session.puzzle_id, snapshot.messages);

  return (
    <AppShell username={profile.username}>
      <div className="xl:grid xl:h-dvh xl:grid-cols-[minmax(0,1fr)_340px] xl:overflow-hidden">
        <aside className="order-first border-b border-line/80 xl:order-none xl:col-start-2 xl:row-start-1 xl:h-full xl:min-h-0 xl:overflow-hidden xl:border-b-0 xl:border-l">
          <GameSidePanel
            keywords={snapshot.keywords}
            expiresAt={session.expires_at}
            startedAt={session.started_at}
            serverNow={snapshot.serverNow}
            status={session.status}
            attempts={snapshot.attempts}
            messageCount={messages.length}
            played={snapshot.progress.played}
            total={snapshot.progress.total}
          />
        </aside>

        <section className="order-2 min-w-0 xl:order-none xl:col-start-1 xl:row-start-1 xl:h-full xl:overflow-y-auto xl:scroll-slim">
          <ChatArchive
            dateLabel={archiveDateLabel()}
            messages={messages}
          />
        </section>
      </div>
    </AppShell>
  );
}
