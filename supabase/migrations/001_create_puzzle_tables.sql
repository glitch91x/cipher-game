-- Cipher Engine: Puzzle Tables Migration
-- Execute this in Supabase SQL Editor or via supabase CLI.
--
-- This migration creates the core schema for the Cipher Engine puzzle game.
-- Security model:
--   - Players (authenticated role) can only READ public puzzle data and their own attempts.
--   - All writes go through the server (service_role) to prevent cheating.
--   - Private puzzle data (answers, keywords) is NEVER accessible to players.

-- ============================================
-- Table: puzzles_public
-- Player-visible puzzle data.
-- Contains the conversation messages that players see when solving a puzzle.
-- This is the parent table — other tables reference it via foreign key.
-- ============================================
CREATE TABLE IF NOT EXISTS puzzles_public (
  id text PRIMARY KEY,
  messages jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================
-- Table: puzzles_private
-- Server-side only. Never expose to players.
--
-- Contains the secret keywords and correct answer for each puzzle.
-- The foreign key to puzzles_public ensures referential integrity,
-- and ON DELETE CASCADE ensures cleanup if a public puzzle is removed.
--
-- SECURITY: No RLS policy grants authenticated users any access.
-- Only the service_role (server-side) can read or write this table.
-- This prevents players from extracting answers via the Supabase client.
-- ============================================
CREATE TABLE IF NOT EXISTS puzzles_private (
  puzzle_id text PRIMARY KEY REFERENCES puzzles_public(id) ON DELETE CASCADE,
  keyword_1 text NOT NULL,
  keyword_2 text NOT NULL,
  correct_answer text NOT NULL,
  target_metadata jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================
-- Table: game_attempts
-- Tracks player submissions.
--
-- Each row represents one player's interaction with one puzzle.
-- The UNIQUE(user_id, puzzle_id) constraint ensures a player can only
-- have one attempt per puzzle — no duplicate submissions.
--
-- The status field uses a CHECK constraint to enforce a valid state machine:
--   assigned → in_progress → submitted → completed
--
-- SECURITY: Players can only SELECT their own rows (via auth.uid()).
-- All INSERT/UPDATE operations are restricted to service_role so the
-- server controls game state transitions — players cannot mark their
-- own attempts as correct or modify submission data.
-- ============================================
CREATE TABLE IF NOT EXISTS game_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  puzzle_id text NOT NULL REFERENCES puzzles_public(id),
  started_at timestamptz,
  submitted_at timestamptz,
  submitted_answer text,
  is_correct boolean,
  status text NOT NULL DEFAULT 'assigned'
    CHECK (status IN ('assigned', 'in_progress', 'submitted', 'completed')),
  UNIQUE(user_id, puzzle_id)
);

-- Index for quick user lookup (dashboard, history queries)
CREATE INDEX IF NOT EXISTS idx_game_attempts_user_id ON game_attempts(user_id);
-- Index for quick puzzle lookup (leaderboard, stats queries)
CREATE INDEX IF NOT EXISTS idx_game_attempts_puzzle_id ON game_attempts(puzzle_id);

-- ============================================
-- Row Level Security
-- ============================================
-- RLS is Supabase's primary access control mechanism. When enabled,
-- NO rows are visible unless an explicit policy grants access.
-- This is a deny-by-default model — much safer than allow-by-default.

-- Enable RLS on all tables. Without this, any authenticated user
-- could read/write all rows via the Supabase client SDK.
ALTER TABLE puzzles_public ENABLE ROW LEVEL SECURITY;
ALTER TABLE puzzles_private ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_attempts ENABLE ROW LEVEL SECURITY;

-- ────────────────────────────────────────────
-- puzzles_public policies
-- ────────────────────────────────────────────

-- Any authenticated player can read all public puzzles.
-- This is intentional: puzzle messages are not secret, only the answers are.
CREATE POLICY "puzzles_public_select" ON puzzles_public
  FOR SELECT TO authenticated
  USING (true);

-- Only the service role (server-side, using the service_role key) can
-- insert new puzzles. This prevents players from injecting fake puzzles.
CREATE POLICY "puzzles_public_admin_insert" ON puzzles_public
  FOR INSERT TO service_role
  WITH CHECK (true);

-- Only service role can update puzzles (e.g., correcting messages).
CREATE POLICY "puzzles_public_admin_update" ON puzzles_public
  FOR UPDATE TO service_role
  USING (true)
  WITH CHECK (true);

-- Only service role can delete puzzles.
CREATE POLICY "puzzles_public_admin_delete" ON puzzles_public
  FOR DELETE TO service_role
  USING (true);

-- ────────────────────────────────────────────
-- puzzles_private policies
-- ────────────────────────────────────────────

-- CRITICAL SECURITY: Only the service role can access this table AT ALL.
-- No policy exists for the 'authenticated' role, so players get zero rows.
-- This protects keywords and correct answers from being leaked via the
-- Supabase client SDK, PostgREST API, or realtime subscriptions.
CREATE POLICY "puzzles_private_service_only" ON puzzles_private
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

-- ────────────────────────────────────────────
-- game_attempts policies
-- ────────────────────────────────────────────

-- Players can read ONLY their own attempts. The auth.uid() function
-- returns the JWT-authenticated user's ID, ensuring row-level isolation.
-- A player cannot see other players' attempts, answers, or scores.
CREATE POLICY "game_attempts_select_own" ON game_attempts
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Only the service role can create new attempts. This means the server
-- decides when a player is assigned a puzzle — players cannot self-assign.
CREATE POLICY "game_attempts_service_insert" ON game_attempts
  FOR INSERT TO service_role
  WITH CHECK (true);

-- Only the service role can update attempts (record answers, mark correct).
-- This is the core anti-cheat measure: players submit answers to the server,
-- which validates them against puzzles_private and updates the attempt.
-- Players NEVER have direct write access to is_correct or status.
CREATE POLICY "game_attempts_service_update" ON game_attempts
  FOR UPDATE TO service_role
  USING (true)
  WITH CHECK (true);

-- NOTE: There are intentionally NO INSERT, UPDATE, or DELETE policies
-- for the 'authenticated' role on game_attempts. This means players
-- cannot create, modify, or delete their own attempts — all mutations
-- must go through server-side API endpoints using the service_role key.
-- This server-authoritative model prevents:
--   1. Players marking their own answers as correct
--   2. Players deleting failed attempts to retry
--   3. Players injecting fake attempt records
