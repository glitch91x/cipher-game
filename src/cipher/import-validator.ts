/**
 * @module import-validator
 *
 * Validates puzzles loaded from a pre-generated `cipher_puzzles.json` file.
 * Independent of the SmolLM2 generation pipeline — reuses only the shared
 * `countWords` utility from `./validator.js`.
 */

import { countWords } from "./validator.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A single message as stored in `cipher_puzzles.json`. */
export interface SourceMessage {
  id: number;
  text: string;
  target: boolean;
  keyword: string | null;
  word_count: number;
}

/** A complete puzzle as stored in `cipher_puzzles.json`. */
export interface SourcePuzzle {
  id: string;
  keywords: { keyword1: string; keyword2: string };
  messages: SourceMessage[];
  answer: string;
  validation: {
    message_count: number;
    keyword1_occurrences: number;
    keyword2_occurrences: number;
    target_count: number;
    valid: boolean;
  };
}

/** Validation result for a single puzzle. */
export interface PuzzleValidationResult {
  puzzleId: string;
  valid: boolean;
  errors: string[];
}

/** Aggregate validation report for a batch of puzzles. */
export interface ValidationReport {
  totalPuzzles: number;
  validPuzzles: number;
  invalidPuzzles: number;
  results: PuzzleValidationResult[];
  timestamp: string;
}

// ---------------------------------------------------------------------------
// Splitter types
// ---------------------------------------------------------------------------

/** Player-facing puzzle: contains only message ids and text. */
export interface PublicPuzzle {
  id: string;
  messages: Array<{ id: number; text: string }>;
}

/** A single target entry kept server-side. */
export interface PrivateTarget {
  message_id: number;
  keyword: string;
  word_count: number;
}

/** Server-side puzzle data: keywords, answer, and targets. */
export interface PrivatePuzzle {
  id: string;
  keywords: { keyword1: string; keyword2: string };
  answer: string;
  targets: PrivateTarget[];
}

// ---------------------------------------------------------------------------
// Keyword helpers
// ---------------------------------------------------------------------------

/**
 * Strip leading and trailing punctuation from a token.
 *
 * Punctuation is any character that is **not** a letter, digit, or underscore
 * (i.e. `\W` in a Unicode-unaware regex). This matches the spec requirement
 * of "stripping leading/trailing punctuation from each token".
 */
function stripPunctuation(token: string): string {
  return token.replace(/^[^\w]+/, "").replace(/[^\w]+$/, "");
}

/**
 * Count case-insensitive whole-token occurrences of `keyword` in `text`.
 *
 * **Matching policy**: split on whitespace to obtain tokens, strip
 * leading/trailing punctuation from each token, then compare
 * case-insensitively against the keyword. This prevents substring matches
 * (e.g. "LAPTOP" should NOT match inside "LAPTOPS").
 *
 * @param text    - The text to search within.
 * @param keyword - The keyword to look for.
 * @returns The number of whole-token occurrences.
 */
export function countKeywordOccurrences(text: string, keyword: string): number {
  const lowerKeyword = keyword.toLowerCase();
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  let count = 0;
  for (const token of tokens) {
    if (stripPunctuation(token).toLowerCase() === lowerKeyword) {
      count++;
    }
  }
  return count;
}

/**
 * Check whether `keyword` appears as a substring inside a **larger** word.
 *
 * Returns `true` when at least one whitespace-separated token contains the
 * keyword (case-insensitive) but is NOT an exact match after punctuation
 * stripping. This detects accidental substring matches such as "LAPTOP"
 * appearing inside "LAPTOPS".
 *
 * @param text    - The text to search within.
 * @param keyword - The keyword to check.
 * @returns `true` if the keyword is found embedded inside a larger word.
 */
export function containsKeywordAsSubstring(text: string, keyword: string): boolean {
  const lowerKeyword = keyword.toLowerCase();
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    const stripped = stripPunctuation(token).toLowerCase();
    // Must appear inside the token but NOT be the whole token.
    if (stripped !== lowerKeyword && stripped.includes(lowerKeyword)) {
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Single puzzle validator
// ---------------------------------------------------------------------------

/**
 * Independently validate a single {@link SourcePuzzle} against all 18 rules.
 *
 * The AI-generated `puzzle.validation.valid` field is **not** trusted —
 * everything is recalculated from scratch.
 *
 * @param puzzle - The puzzle to validate.
 * @returns A {@link PuzzleValidationResult} with any detected errors.
 */
export function validateSourcePuzzle(puzzle: SourcePuzzle): PuzzleValidationResult {
  const errors: string[] = [];

  const { keyword1, keyword2 } = puzzle.keywords;
  const messages = puzzle.messages;
  const targetMessages = messages.filter((m) => m.target);
  const nonTargetMessages = messages.filter((m) => !m.target);

  // Rule 17 — puzzle ID must be non-empty (cross-puzzle uniqueness checked in batch).
  if (!puzzle.id || puzzle.id.trim().length === 0) {
    errors.push("Rule 17: Puzzle ID is empty");
  }

  // Rule 1 — exactly 60 messages.
  if (messages.length !== 60) {
    errors.push(`Rule 1: Expected 60 messages, got ${messages.length}`);
  }

  // Rule 2 — exactly 2 non-empty, distinct keywords.
  if (!keyword1 || keyword1.trim().length === 0) {
    errors.push("Rule 2: keyword1 is empty");
  }
  if (!keyword2 || keyword2.trim().length === 0) {
    errors.push("Rule 2: keyword2 is empty");
  }
  if (
    keyword1 &&
    keyword2 &&
    keyword1.trim().toLowerCase() === keyword2.trim().toLowerCase()
  ) {
    errors.push("Rule 2: keyword1 and keyword2 are not distinct");
  }

  // Rule 3 — exactly 3 occurrences of keyword1 across all messages.
  const kw1Total = messages.reduce(
    (sum, m) => sum + countKeywordOccurrences(m.text, keyword1),
    0,
  );
  if (kw1Total !== 3) {
    errors.push(
      `Rule 3: keyword1 "${keyword1}" has ${kw1Total} occurrences, expected 3`,
    );
  }

  // Rule 4 — exactly 3 occurrences of keyword2 across all messages.
  const kw2Total = messages.reduce(
    (sum, m) => sum + countKeywordOccurrences(m.text, keyword2),
    0,
  );
  if (kw2Total !== 3) {
    errors.push(
      `Rule 4: keyword2 "${keyword2}" has ${kw2Total} occurrences, expected 3`,
    );
  }

  // Rule 5 — exactly 6 target messages.
  if (targetMessages.length !== 6) {
    errors.push(
      `Rule 5: Expected 6 target messages, got ${targetMessages.length}`,
    );
  }

  // Rule 6 — exactly 3 targets assigned to keyword1.
  const kw1Targets = targetMessages.filter(
    (m) => m.keyword?.toLowerCase() === keyword1.toLowerCase(),
  );
  if (kw1Targets.length !== 3) {
    errors.push(
      `Rule 6: Expected 3 target messages for keyword1, got ${kw1Targets.length}`,
    );
  }

  // Rule 7 — exactly 3 targets assigned to keyword2.
  const kw2Targets = targetMessages.filter(
    (m) => m.keyword?.toLowerCase() === keyword2.toLowerCase(),
  );
  if (kw2Targets.length !== 3) {
    errors.push(
      `Rule 7: Expected 3 target messages for keyword2, got ${kw2Targets.length}`,
    );
  }

  // Rule 8 — every target contains its assigned keyword exactly once (whole-token).
  for (const m of targetMessages) {
    if (!m.keyword) {
      errors.push(
        `Rule 8: Target message ${m.id} has no assigned keyword`,
      );
      continue;
    }
    const occ = countKeywordOccurrences(m.text, m.keyword);
    if (occ !== 1) {
      errors.push(
        `Rule 8: Target message ${m.id} contains keyword "${m.keyword}" ${occ} times, expected 1`,
      );
    }
  }

  // Rule 9 — no non-target message contains either keyword (whole-token).
  for (const m of nonTargetMessages) {
    if (countKeywordOccurrences(m.text, keyword1) > 0) {
      errors.push(
        `Rule 9: Non-target message ${m.id} contains keyword1 "${keyword1}"`,
      );
    }
    if (countKeywordOccurrences(m.text, keyword2) > 0) {
      errors.push(
        `Rule 9: Non-target message ${m.id} contains keyword2 "${keyword2}"`,
      );
    }
  }

  // Rule 10 — every target has between 1 and 9 whitespace-separated words.
  for (const m of targetMessages) {
    const wc = countWords(m.text);
    if (wc < 1 || wc > 9) {
      errors.push(
        `Rule 10: Target message ${m.id} has ${wc} words, must be 1–9`,
      );
    }
  }

  // Rule 11 — stored word_count matches actual count for every message.
  for (const m of messages) {
    const actual = countWords(m.text);
    if (m.word_count !== actual) {
      errors.push(
        `Rule 11: Message ${m.id} stored word_count=${m.word_count}, actual=${actual}`,
      );
    }
  }

  // Rule 13 — answer is exactly six numeric digits (may have leading zeros).
  if (!/^\d{6}$/.test(puzzle.answer)) {
    errors.push(
      `Rule 13: Answer "${puzzle.answer}" is not exactly six numeric digits`,
    );
  }

  // Rule 12 — answer matches word counts of targets in display order (message id).
  const sortedTargets = [...targetMessages].sort((a, b) => a.id - b.id);
  const computedAnswer = sortedTargets
    .map((m) => countWords(m.text).toString())
    .join("");
  if (puzzle.answer !== computedAnswer) {
    errors.push(
      `Rule 12: Answer "${puzzle.answer}" does not match computed answer "${computedAnswer}"`,
    );
  }

  // Rule 14 — no duplicate message IDs.
  const idSet = new Set<number>();
  for (const m of messages) {
    if (idSet.has(m.id)) {
      errors.push(`Rule 14: Duplicate message ID ${m.id}`);
    }
    idSet.add(m.id);
  }

  // Rule 15 — no duplicate message texts.
  const textSet = new Set<string>();
  for (const m of messages) {
    if (textSet.has(m.text)) {
      errors.push(`Rule 15: Duplicate message text "${m.text}"`);
    }
    textSet.add(m.text);
  }

  // Rule 16 — all messages have valid, non-empty text after trimming.
  for (const m of messages) {
    if (!m.text || m.text.trim().length === 0) {
      errors.push(`Rule 16: Message ${m.id} has empty or whitespace-only text`);
    }
  }

  // Rule 18 — warn if a keyword appears as a substring inside a larger word.
  for (const m of messages) {
    if (containsKeywordAsSubstring(m.text, keyword1)) {
      errors.push(
        `Rule 18: Message ${m.id} contains keyword1 "${keyword1}" as substring of a larger word`,
      );
    }
    if (containsKeywordAsSubstring(m.text, keyword2)) {
      errors.push(
        `Rule 18: Message ${m.id} contains keyword2 "${keyword2}" as substring of a larger word`,
      );
    }
  }

  return {
    puzzleId: puzzle.id,
    valid: errors.length === 0,
    errors,
  };
}

// ---------------------------------------------------------------------------
// Batch validator
// ---------------------------------------------------------------------------

/**
 * Validate an array of puzzles and produce an aggregate {@link ValidationReport}.
 *
 * In addition to per-puzzle validation, this checks for duplicate puzzle IDs
 * across the entire batch.
 *
 * @param puzzles - The array of puzzles to validate.
 * @returns A complete validation report.
 */
export function validateAllPuzzles(puzzles: SourcePuzzle[]): ValidationReport {
  const results: PuzzleValidationResult[] = puzzles.map(validateSourcePuzzle);

  // Cross-puzzle check: duplicate puzzle IDs.
  const idCounts = new Map<string, number>();
  for (const p of puzzles) {
    idCounts.set(p.id, (idCounts.get(p.id) ?? 0) + 1);
  }
  for (const [id, count] of idCounts) {
    if (count > 1) {
      // Append the duplicate-ID error to every result that shares the ID.
      for (const result of results) {
        if (result.puzzleId === id) {
          result.errors.push(
            `Batch: Duplicate puzzle ID "${id}" (appears ${count} times)`,
          );
          result.valid = false;
        }
      }
    }
  }

  const validPuzzles = results.filter((r) => r.valid).length;

  return {
    totalPuzzles: puzzles.length,
    validPuzzles,
    invalidPuzzles: puzzles.length - validPuzzles,
    results,
    timestamp: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Splitter functions
// ---------------------------------------------------------------------------

/**
 * Extract the player-facing (public) view of a puzzle.
 *
 * Strips **all** private data: keywords, target flags, keyword assignments,
 * word counts, answers, and validation metadata. Only the puzzle `id` and
 * messages (each with just `id` and `text`) are kept.
 *
 * @param puzzle - The full source puzzle.
 * @returns A {@link PublicPuzzle} safe to send to the player.
 */
export function splitPublic(puzzle: SourcePuzzle): PublicPuzzle {
  return {
    id: puzzle.id,
    messages: puzzle.messages.map((m) => ({ id: m.id, text: m.text })),
  };
}

/**
 * Extract the server-side (private) data for a puzzle.
 *
 * Returns the puzzle `id`, `keywords`, `answer`, and a `targets` array sorted
 * by message id (display order). Each target contains `message_id`, `keyword`,
 * and `word_count`.
 *
 * @param puzzle - The full source puzzle.
 * @returns A {@link PrivatePuzzle} for server-side answer verification.
 */
export function splitPrivate(puzzle: SourcePuzzle): PrivatePuzzle {
  const targets: PrivateTarget[] = puzzle.messages
    .filter((m) => m.target)
    .sort((a, b) => a.id - b.id)
    .map((m) => ({
      message_id: m.id,
      keyword: m.keyword!,
      word_count: m.word_count,
    }));

  return {
    id: puzzle.id,
    keywords: puzzle.keywords,
    answer: puzzle.answer,
    targets,
  };
}
