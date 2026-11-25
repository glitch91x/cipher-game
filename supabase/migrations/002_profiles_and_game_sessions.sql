-- Cipher//60 Web Application
-- Profiles, authoritative game sessions, and answer-attempt history.
--
-- Additive only. Existing puzzles_public, puzzles_private, and game_attempts
-- rows are preserved. All player-facing access goes through server-side route
-- handlers using the service role; RLS remains enabled as a deny-by-default
-- second layer.

-- ============================================
-- Table: profiles
-- One row per player. Usernames and college IDs are unique.
-- ============================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL,
  username_key text GENERATED ALWAYS AS (lower(username)) STORED,
  college_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_username_format
    CHECK (username ~ '^[A-Za-z][A-Za-z0-9_]{2,19}$'),
  CONSTRAINT profiles_college_id_format
    CHECK (college_id ~ '^202[0-9]{7}$')
);

-- Idempotent for projects that already created profiles from an earlier draft.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username_key text
  GENERATED ALWAYS AS (lower(username)) STORED;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_key
  ON public.profiles (username_key);
CREATE UNIQUE INDEX IF NOT EXISTS profiles_college_id_key
  ON public.profiles (college_id);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
-- No policies: only the service role (server-side) can read or write profiles.

-- ============================================
-- game_attempts: authoritative timer and result fields
-- Existing columns are retained. The status constraint is expanded to allow
-- an explicit 'expired' terminal state.
-- ============================================
ALTER TABLE public.game_attempts ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE public.game_attempts ADD COLUMN IF NOT EXISTS completed_at timestamptz;
ALTER TABLE public.game_attempts ADD COLUMN IF NOT EXISTS duration_ms integer;

ALTER TABLE public.game_attempts
  DROP CONSTRAINT IF EXISTS game_attempts_status_check;
ALTER TABLE public.game_attempts
  ADD CONSTRAINT game_attempts_status_check
  CHECK (status IN ('assigned', 'in_progress', 'submitted', 'completed', 'expired'));

-- Atomic one-session-per-player guard. The existing table is expected to be
-- empty of conflicts; the unique index prevents concurrent double assignment.
CREATE UNIQUE INDEX IF NOT EXISTS game_attempts_one_session_per_user
  ON public.game_attempts (user_id);

CREATE INDEX IF NOT EXISTS idx_game_attempts_leaderboard
  ON public.game_attempts (duration_ms)
  WHERE status = 'completed' AND is_correct = true;

-- Referential integrity for new rows. NOT VALID avoids rejecting any legacy
-- rows that may exist without a profile.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'game_attempts_user_profile_fk'
  ) THEN
    ALTER TABLE public.game_attempts
      ADD CONSTRAINT game_attempts_user_profile_fk
      FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE
      NOT VALID;
  END IF;
END $$;

-- ============================================
-- Table: answer_attempts
-- Audit trail for every submitted code. Server-only.
-- ============================================
CREATE TABLE IF NOT EXISTS public.answer_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.game_attempts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  submitted_answer text NOT NULL,
  is_correct boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_answer_attempts_session
  ON public.answer_attempts (session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_answer_attempts_user
  ON public.answer_attempts (user_id, created_at DESC);

ALTER TABLE public.answer_attempts ENABLE ROW LEVEL SECURITY;
-- No policies: service role only.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'answer_attempts_user_profile_fk'
  ) THEN
    ALTER TABLE public.answer_attempts
      ADD CONSTRAINT answer_attempts_user_profile_fk
      FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE
      NOT VALID;
  END IF;
END $$;

COMMENT ON TABLE public.profiles IS
  'CIPHER//60 player profiles. Server-only access; usernames and college IDs are unique.';
COMMENT ON TABLE public.answer_attempts IS
  'Audit log of submitted codes. Server-only access; never returned to players.';
COMMENT ON COLUMN public.game_attempts.expires_at IS
  'Server-calculated expiry. The client never sets this value.';
COMMENT ON COLUMN public.game_attempts.duration_ms IS
  'Official completion duration calculated from server timestamps.';
