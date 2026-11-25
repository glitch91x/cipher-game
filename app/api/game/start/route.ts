import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/auth";
import {
  getPlayerProgress,
  getPuzzleKeywords,
  startOrResumeSession,
} from "@/lib/game";
import { errorResponse, isSameOrigin } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return errorResponse("This request did not originate from the archive.", 403);
  }

  const profile = await getCurrentProfile();
  if (!profile) return errorResponse("Your session has ended. Log in again.", 401);

  const started = await startOrResumeSession(profile.id);

  if (started.exhausted) {
    const progress = await getPlayerProgress(profile.id);
    return NextResponse.json(
      {
        error: `All ${progress.total || 97} puzzles have been assigned to this account.`,
        exhausted: true,
      },
      {
        status: 409,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  const session = started.session;
  const keywords = await getPuzzleKeywords(session.puzzle_id);
  const now = Date.now();
  const expiry = session.expires_at ? Date.parse(session.expires_at) : Number.NaN;

  return NextResponse.json(
    {
      keywords,
      status: session.status,
      startedAt: session.started_at,
      expiresAt: session.expires_at,
      serverNow: new Date(now).toISOString(),
      remainingMs: Number.isFinite(expiry) ? Math.max(0, expiry - now) : 0,
      resumed: started.resumed,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
