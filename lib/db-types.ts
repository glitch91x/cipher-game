export type GameStatus =
  | "assigned"
  | "in_progress"
  | "submitted"
  | "completed"
  | "expired"
  | "abandoned";

export type Profile = {
  id: string;
  username: string;
  college_id: string;
  created_at: string;
};

export type GameSession = {
  id: string;
  user_id: string;
  puzzle_id: string;
  started_at: string | null;
  submitted_at: string | null;
  submitted_answer: string | null;
  is_correct: boolean | null;
  status: GameStatus;
  expires_at: string | null;
  completed_at: string | null;
  duration_ms: number | null;
};

export type PuzzlePublicRow = {
  id: string;
  messages: { id: number; text: string }[];
};

export type PuzzlePrivateRow = {
  puzzle_id: string;
  correct_answer: string;
};

export type PlayerProgress = {
  played: number;
  completed: number;
  total: number;
  exhausted: boolean;
};

export type PlayerBest = {
  rank: number;
  totalSolvers: number;
  durationMs: number;
  completedAt: string;
};

export type LeaderboardEntry = {
  userId: string;
  username: string;
  durationMs: number;
  completedAt: string;
  rank: number;
};
