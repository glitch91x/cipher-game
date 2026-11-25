import "server-only";

import { DEFAULT_GAME_DURATION_MINUTES } from "./constants";

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET is missing or too short. Add a 32+ character secret to .env."
    );
  }
  return secret;
}

export function getGameDurationMs(): number {
  const raw = Number(process.env.GAME_DURATION_MINUTES ?? DEFAULT_GAME_DURATION_MINUTES);
  const minutes =
    Number.isFinite(raw) && raw >= 5 && raw <= 180
      ? Math.trunc(raw)
      : DEFAULT_GAME_DURATION_MINUTES;
  return minutes * 60 * 1000;
}

export function getGameDurationMinutes(): number {
  return Math.round(getGameDurationMs() / 60_000);
}
