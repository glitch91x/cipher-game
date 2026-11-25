import "server-only";

import { timingSafeEqual } from "node:crypto";

import {
  ATTEMPT_WINDOW_MS,
  MAX_ATTEMPTS_PER_WINDOW,
  MESSAGE_COUNT,
} from "./constants";
import { getGameDurationMinutes, getGameDurationMs } from "./config";
import type {
  GameSession,
  GameStatus,
  PlayerProgress,
  PuzzlePrivateRow,
  PuzzlePublicRow,
} from "./db-types";
import { getPlayerRank } from "./leaderboard";
import { getAdminClient } from "./supabase/admin";
import { isValidAnswer } from "./validation";

type MessageRow = { id: number; text: string };

export const ACTIVE_STATUSES: GameStatus[] = [
  "assigned",
  "in_progress",
  "submitted",
];

export function isActiveStatus(status: GameStatus): boolean {
  return ACTIVE_STATUSES.includes(status);
}

export function isTerminalStatus(status: GameStatus): boolean {
  return status === "completed" || status === "expired" || status === "abandoned";
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function findActiveSession(userId: string): Promise<GameSession | null> {
  const { data, error } = await getAdminClient()
    .from("game_attempts")
    .select("*")
    .eq("user_id", userId)
    .in("status", ACTIVE_STATUSES)
    .order("started_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load the active game session: ${error.message}`);
  }
  return (data as GameSession | null) ?? null;
}

async function findLatestTerminalSession(userId: string): Promise<GameSession | null> {
  const { data, error } = await getAdminClient()
    .from("game_attempts")
    .select("*")
    .eq("user_id", userId)
    .in("status", ["completed", "expired", "abandoned"])
    .order("started_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load the latest result: ${error.message}`);
  }
  return (data as GameSession | null) ?? null;
}

async function findLatestSession(userId: string): Promise<GameSession | null> {
  const { data, error } = await getAdminClient()
    .from("game_attempts")
    .select("*")
    .eq("user_id", userId)
    .order("started_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load the game session: ${error.message}`);
  }
  return (data as GameSession | null) ?? null;
}

async function updateSession(
  sessionId: string,
  patch: Record<string, unknown>
): Promise<GameSession | null> {
  const { data, error } = await getAdminClient()
    .from("game_attempts")
    .update(patch)
    .eq("id", sessionId)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new Error(`Could not update the game session: ${error.message}`);
  }
  return (data as GameSession | null) ?? null;
}

async function markExpired(session: GameSession): Promise<GameSession> {
  if (session.status === "expired") return session;

  const { data, error } = await getAdminClient()
    .from("game_attempts")
    .update({ status: "expired" })
    .eq("id", session.id)
    .in("status", ACTIVE_STATUSES)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new Error(`Could not close the expired session: ${error.message}`);
  }

  return (data as GameSession | null) ?? { ...session, status: "expired" };
}

async function reconcileSession(session: GameSession): Promise<GameSession> {
  if (isTerminalStatus(session.status)) {
    return session;
  }

  const now = Date.now();
  const duration = getGameDurationMs();
  const parsedStart = session.started_at ? Date.parse(session.started_at) : Number.NaN;
  const startedMs = Number.isFinite(parsedStart) ? parsedStart : now;
  const parsedExpiry = session.expires_at ? Date.parse(session.expires_at) : Number.NaN;
  const expiresMs = Number.isFinite(parsedExpiry) ? parsedExpiry : startedMs + duration;

  const patch: Record<string, unknown> = {};
  if (!session.started_at) patch.started_at = new Date(startedMs).toISOString();
  if (!session.expires_at) patch.expires_at = new Date(expiresMs).toISOString();
  if (session.status === "assigned" || session.status === "submitted") {
    patch.status = "in_progress";
  }

  if (isActiveStatus(session.status) && expiresMs <= now) {
    patch.status = "expired";
  }

  if (Object.keys(patch).length === 0) return session;

  const updated = await updateSession(session.id, patch);
  return updated ?? ({ ...session, ...patch } as GameSession);
}

export type StartGameResult =
  | { session: GameSession; resumed: boolean; exhausted: false }
  | { session: null; resumed: false; exhausted: true };

export async function startOrResumeSession(userId: string): Promise<StartGameResult> {
  const { data, error } = await getAdminClient().rpc("start_game_session", {
    p_user_id: userId,
    p_duration_minutes: getGameDurationMinutes(),
  });

  if (error) {
    throw new Error(`Could not start a game session: ${error.message}`);
  }

  const payload = data as {
    session?: GameSession | null;
    resumed?: boolean;
    exhausted?: boolean;
  } | null;

  if (!payload?.session || payload.exhausted) {
    return { session: null, resumed: false, exhausted: true };
  }

  return {
    session: payload.session,
    resumed: Boolean(payload.resumed),
    exhausted: false,
  };
}

export async function getActiveSession(userId: string): Promise<GameSession | null> {
  const active = await findActiveSession(userId);
  if (!active) return null;
  const session = await reconcileSession(active);
  return isActiveStatus(session.status) ? session : null;
}

export async function getLatestSession(userId: string): Promise<GameSession | null> {
  const latest = await findLatestSession(userId);
  if (!latest) return null;
  return reconcileSession(latest);
}

export async function getLatestTerminalSession(
  userId: string
): Promise<GameSession | null> {
  return findLatestTerminalSession(userId);
}

export async function getPlayerProgress(userId: string): Promise<PlayerProgress> {
  const { data, error } = await getAdminClient().rpc("get_player_progress", {
    p_user_id: userId,
  });

  if (error) {
    throw new Error(`Could not load player progress: ${error.message}`);
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | Partial<PlayerProgress>
    | null;

  return {
    played: Number(row?.played ?? 0),
    completed: Number(row?.completed ?? 0),
    total: Number(row?.total ?? 0),
    exhausted: Boolean(row?.exhausted),
  };
}

export async function getPuzzleMessages(puzzleId: string): Promise<MessageRow[]> {
  const { data, error } = await getAdminClient()
    .from("puzzles_public")
    .select("id, messages")
    .eq("id", puzzleId)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load the archive: ${error.message}`);
  }

  const row = data as PuzzlePublicRow | null;
  if (!row || !Array.isArray(row.messages)) {
    throw new Error("The assigned archive could not be found.");
  }

  const messages = row.messages
    .filter(
      (message): message is MessageRow =>
        !!message &&
        typeof message.id === "number" &&
        Number.isFinite(message.id) &&
        typeof message.text === "string"
    )
    .sort((a, b) => a.id - b.id);

  if (messages.length !== MESSAGE_COUNT) {
    throw new Error("The assigned archive is incomplete.");
  }

  return messages;
}

type PuzzleKeywordsRow = {
  puzzle_id: string;
  keyword_1: string;
  keyword_2: string;
};

/**
 * Returns only the two target keywords for an archive.
 * Answers, target message ids, and word counts never leave the server.
 */
export async function getPuzzleKeywords(puzzleId: string): Promise<[string, string]> {
  const { data, error } = await getAdminClient()
    .from("puzzles_private")
    .select("puzzle_id, keyword_1, keyword_2")
    .eq("puzzle_id", puzzleId)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load the target keywords: ${error.message}`);
  }

  const row = data as PuzzleKeywordsRow | null;
  if (!row || typeof row.keyword_1 !== "string" || typeof row.keyword_2 !== "string") {
    throw new Error("The target keywords for this archive are missing.");
  }

  return [row.keyword_1, row.keyword_2];
}

export async function getAttemptCount(sessionId: string): Promise<number> {
  const { count, error } = await getAdminClient()
    .from("answer_attempts")
    .select("id", { count: "exact", head: true })
    .eq("session_id", sessionId);

  if (error) {
    throw new Error(`Could not count attempts: ${error.message}`);
  }
  return count ?? 0;
}

function remainingFrom(session: GameSession, now: number): number {
  if (!session.expires_at) return 0;
  const expiry = Date.parse(session.expires_at);
  if (!Number.isFinite(expiry)) return 0;
  return Math.max(0, expiry - now);
}

export type GameSnapshot = {
  session: GameSession;
  messages: MessageRow[];
  keywords: [string, string];
  attempts: number;
  progress: PlayerProgress;
  serverNow: string;
  remainingMs: number;
};

export async function getActiveGameSnapshot(
  userId: string
): Promise<GameSnapshot | null> {
  const session = await getActiveSession(userId);
  if (!session) return null;

  const now = Date.now();
  const [messages, keywords, attempts, progress] = await Promise.all([
    getPuzzleMessages(session.puzzle_id),
    getPuzzleKeywords(session.puzzle_id),
    getAttemptCount(session.id),
    getPlayerProgress(userId),
  ]);

  return {
    session,
    messages,
    keywords,
    attempts,
    progress,
    serverNow: new Date(now).toISOString(),
    remainingMs: remainingFrom(session, now),
  };
}

export type SubmitResult =
  | {
      outcome: "correct";
      durationMs: number;
      completedAt: string;
      remainingMs: 0;
    }
  | {
      outcome: "incorrect";
      attempts: number;
      remainingMs: number;
    }
  | { outcome: "expired" }
  | {
      outcome: "completed";
      durationMs: number | null;
      completedAt: string | null;
    }
  | { outcome: "invalid" }
  | { outcome: "not_found" }
  | { outcome: "rate_limited"; retryAfterMs: number };

export async function submitAnswer(
  userId: string,
  answer: string
): Promise<SubmitResult> {
  // Prefer the active session even if a legacy row has a later start timestamp.
  const found =
    (await findActiveSession(userId)) ?? (await findLatestSession(userId));
  if (!found) return { outcome: "not_found" };

  const session = await reconcileSession(found);

  if (session.status === "completed") {
    return {
      outcome: "completed",
      durationMs: session.duration_ms,
      completedAt: session.completed_at,
    };
  }
  if (session.status === "expired") return { outcome: "expired" };
  if (session.status === "abandoned") return { outcome: "not_found" };

  const now = Date.now();
  if (remainingFrom(session, now) <= 0) {
    await markExpired(session);
    return { outcome: "expired" };
  }

  if (!isValidAnswer(answer)) return { outcome: "invalid" };

  const { data: privateRow, error: privateError } = await getAdminClient()
    .from("puzzles_private")
    .select("puzzle_id, correct_answer")
    .eq("puzzle_id", session.puzzle_id)
    .maybeSingle();

  if (privateError) {
    throw new Error(`Could not verify the archive: ${privateError.message}`);
  }

  const secret = privateRow as PuzzlePrivateRow | null;
  if (!secret) {
    throw new Error("The verification record for this archive is missing.");
  }

  const isCorrect = safeEqual(answer, secret.correct_answer);

  if (!isCorrect) {
    const windowStart = new Date(now - ATTEMPT_WINDOW_MS).toISOString();
    const { count: recent, error: rateError } = await getAdminClient()
      .from("answer_attempts")
      .select("id", { count: "exact", head: true })
      .eq("session_id", session.id)
      .gte("created_at", windowStart);

    if (rateError) {
      throw new Error(`Could not check the attempt rate: ${rateError.message}`);
    }

    if ((recent ?? 0) >= MAX_ATTEMPTS_PER_WINDOW) {
      return { outcome: "rate_limited", retryAfterMs: ATTEMPT_WINDOW_MS };
    }

    const { error: attemptError } = await getAdminClient()
      .from("answer_attempts")
      .insert({
        session_id: session.id,
        user_id: userId,
        submitted_answer: answer,
        is_correct: false,
      });

    if (attemptError) {
      throw new Error(`Could not record the attempt: ${attemptError.message}`);
    }

    const attempts = await getAttemptCount(session.id);
    return {
      outcome: "incorrect",
      attempts,
      remainingMs: remainingFrom(session, now),
    };
  }

  // Completion, duration, and the correct-answer audit row are one DB transaction.
  const { data, error } = await getAdminClient().rpc("complete_game_session", {
    p_session_id: session.id,
    p_user_id: userId,
    p_submitted_answer: answer,
  });

  if (error) {
    throw new Error(`Could not complete the session: ${error.message}`);
  }

  const payload = data as {
    outcome?: string;
    session?: GameSession | null;
  } | null;

  switch (payload?.outcome) {
    case "correct": {
      const completed = payload.session;
      const startedMs = session.started_at
        ? Date.parse(session.started_at)
        : Number.NaN;
      const fallbackDuration = Math.max(
        0,
        now - (Number.isFinite(startedMs) ? startedMs : now)
      );
      return {
        outcome: "correct",
        durationMs: completed?.duration_ms ?? fallbackDuration,
        completedAt: completed?.completed_at ?? new Date(now).toISOString(),
        remainingMs: 0,
      };
    }
    case "completed":
      return {
        outcome: "completed",
        durationMs: payload.session?.duration_ms ?? null,
        completedAt: payload.session?.completed_at ?? null,
      };
    case "expired":
      return { outcome: "expired" };
    case "incorrect": {
      const attempts = await getAttemptCount(session.id);
      return {
        outcome: "incorrect",
        attempts,
        remainingMs: remainingFrom(session, now),
      };
    }
    default:
      return { outcome: "not_found" };
  }
}

export type ResultSnapshot = {
  session: GameSession;
  state: "completed" | "expired" | "active";
  rank: number | null;
  totalSolvers: number;
  durationMs: number | null;
  bestDurationMs: number | null;
  bestCompletedAt: string | null;
  progress: PlayerProgress;
  serverNow: string;
};

export async function getResultSnapshot(
  userId: string
): Promise<ResultSnapshot | null> {
  const active = await getActiveSession(userId);
  const session = active ?? (await findLatestTerminalSession(userId));
  if (!session) return null;

  const now = new Date().toISOString();
  const [progress, best] = await Promise.all([
    getPlayerProgress(userId),
    getPlayerRank(userId),
  ]);

  const bestFields: {
    rank: number | null;
    totalSolvers: number;
    durationMs: number | null;
    completedAt: string | null;
  } = {
    rank: best?.rank ?? null,
    totalSolvers: best?.totalSolvers ?? 0,
    durationMs: best?.durationMs ?? null,
    completedAt: best?.completedAt ?? null,
  };

  if (isActiveStatus(session.status)) {
    return {
      session,
      state: "active",
      rank: bestFields.rank,
      totalSolvers: bestFields.totalSolvers,
      durationMs: null,
      bestDurationMs: bestFields.durationMs,
      bestCompletedAt: bestFields.completedAt,
      progress,
      serverNow: now,
    };
  }

  if (session.status === "completed") {
    const startedMs = session.started_at ? Date.parse(session.started_at) : Number.NaN;
    const completedMs = session.completed_at ? Date.parse(session.completed_at) : Number.NaN;
    const fallbackDuration =
      Number.isFinite(startedMs) && Number.isFinite(completedMs)
        ? Math.max(0, completedMs - startedMs)
        : null;
    const durationMs = session.duration_ms ?? fallbackDuration;

    return {
      session,
      state: "completed",
      rank: bestFields.rank,
      totalSolvers: bestFields.totalSolvers,
      durationMs,
      bestDurationMs: bestFields.durationMs,
      bestCompletedAt: bestFields.completedAt,
      progress,
      serverNow: now,
    };
  }

  return {
    session,
    state: "expired",
    rank: bestFields.rank,
    totalSolvers: bestFields.totalSolvers,
    durationMs: null,
    bestDurationMs: bestFields.durationMs,
    bestCompletedAt: bestFields.completedAt,
    progress,
    serverNow: now,
  };
}

export type SessionState = {
  session: GameSession;
  keywords: [string, string];
  attempts: number;
  serverNow: string;
  remainingMs: number;
};

export async function getActiveSessionState(
  userId: string
): Promise<SessionState | null> {
  const session = await getActiveSession(userId);
  if (!session) return null;

  const now = Date.now();
  const [attempts, keywords] = await Promise.all([
    getAttemptCount(session.id),
    getPuzzleKeywords(session.puzzle_id),
  ]);
  return {
    session,
    keywords,
    attempts,
    serverNow: new Date(now).toISOString(),
    remainingMs: remainingFrom(session, now),
  };
}
