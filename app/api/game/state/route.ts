import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/auth";
import { getActiveSessionState } from "@/lib/game";
import { errorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return errorResponse("Your session has ended. Log in again.", 401);

  const state = await getActiveSessionState(profile.id);
  if (!state) return errorResponse("No active game session exists.", 404);

  return NextResponse.json(
    {
      keywords: state.keywords,
      status: state.session.status,
      startedAt: state.session.started_at,
      expiresAt: state.session.expires_at,
      serverNow: state.serverNow,
      remainingMs: state.remainingMs,
      attempts: state.attempts,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
