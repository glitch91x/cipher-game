import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/auth";
import { submitAnswer } from "@/lib/game";
import { errorResponse, isSameOrigin, readJsonObject } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return errorResponse("This request did not originate from the archive.", 403);
  }

  const profile = await getCurrentProfile();
  if (!profile) return errorResponse("Your session has ended. Log in again.", 401);

  const body = await readJsonObject(request);
  if (!body || typeof body.answer !== "string") {
    return errorResponse("A six-digit code is required.", 400);
  }

  const answer = body.answer.trim();
  const result = await submitAnswer(profile.id, answer);

  switch (result.outcome) {
    case "correct":
      return NextResponse.json(
        {
          correct: true,
          status: "completed",
          durationMs: result.durationMs,
          completedAt: result.completedAt,
          remainingMs: 0,
        },
        { headers: { "Cache-Control": "no-store" } }
      );

    case "incorrect":
      return NextResponse.json(
        {
          correct: false,
          status: "active",
          attempts: result.attempts,
          remainingMs: result.remainingMs,
        },
        { headers: { "Cache-Control": "no-store" } }
      );

    case "expired":
      return NextResponse.json(
        { correct: false, expired: true, remainingMs: 0 },
        { headers: { "Cache-Control": "no-store" } }
      );

    case "completed":
      return NextResponse.json(
        {
          correct: false,
          alreadyCompleted: true,
          durationMs: result.durationMs,
          completedAt: result.completedAt,
        },
        { headers: { "Cache-Control": "no-store" } }
      );

    case "invalid":
      return errorResponse("Enter exactly six digits.", 400);

    case "not_found":
      return errorResponse("No active game session exists. Return to the briefing.", 409);

    case "rate_limited":
      return NextResponse.json(
        {
          error: "Too many attempts. Wait a moment before trying again.",
          correct: false,
          retryAfterMs: result.retryAfterMs,
        },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(Math.ceil(result.retryAfterMs / 1000)),
          },
        }
      );

    default:
      return errorResponse("The answer could not be verified.", 500);
  }
}
