import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  validateSourcePuzzle,
  validateAllPuzzles,
  splitPublic,
  splitPrivate,
  countKeywordOccurrences,
  containsKeywordAsSubstring,
  type SourcePuzzle,
  type SourceMessage,
} from "../src/cipher/import-validator.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");
const cipherPuzzlesPath = resolve(projectRoot, "cipher_puzzles.json");

/**
 * Creates a minimal valid SourcePuzzle with 60 messages (6 targets, 54 non-targets),
 * distinct keywords, exact word counts, correct answer matching target word counts
 * in displayed order, no duplicates, and no keyword leakage.
 */
function makeValidPuzzle(overrides: Partial<SourcePuzzle> = {}): SourcePuzzle {
  const keyword1 = "ALPHA";
  const keyword2 = "BETA";

  // 6 targets at positions 4, 12, 24, 35, 46, 57
  const targetDefs = [
    { id: 4, keyword: keyword1, text: "I tested ALPHA today.", word_count: 4 },
    { id: 12, keyword: keyword2, text: "We use BETA here.", word_count: 4 },
    { id: 24, keyword: keyword1, text: "Try ALPHA now.", word_count: 3 },
    { id: 35, keyword: keyword2, text: "About BETA.", word_count: 2 },
    { id: 46, keyword: keyword1, text: "My team uses ALPHA for projects.", word_count: 6 },
    { id: 57, keyword: keyword2, text: "We discussed BETA today.", word_count: 4 },
  ];

  const targetMap = new Map(targetDefs.map((t) => [t.id, t]));
  const messages: SourceMessage[] = [];

  for (let i = 1; i <= 60; i++) {
    const target = targetMap.get(i);
    if (target) {
      messages.push({
        id: i,
        text: target.text,
        target: true,
        keyword: target.keyword,
        word_count: target.word_count,
      });
    } else {
      messages.push({
        id: i,
        text: `Ordinary conversation update number ${i} is shared here.`,
        target: false,
        keyword: null,
        word_count: 8,
      });
    }
  }

  // Answer is concatenated word counts of targets sorted by id: 4, 4, 3, 2, 6, 4
  const answer = "443264";

  return {
    id: "TEST_P001",
    keywords: { keyword1, keyword2 },
    messages,
    answer,
    validation: {
      message_count: 60,
      keyword1_occurrences: 3,
      keyword2_occurrences: 3,
      target_count: 6,
      valid: true,
    },
    ...overrides,
  };
}

// ── Unit Tests: Keyword Matching & Token Policy ────────────────────────────

test("countKeywordOccurrences: matches whole token case-insensitively with punctuation", () => {
  assert.equal(countKeywordOccurrences("I bought a ROBOT today.", "ROBOT"), 1);
  assert.equal(countKeywordOccurrences("robot, robot! robot?", "ROBOT"), 3);
  assert.equal(countKeywordOccurrences("Is that a robot?", "robot"), 1);
  assert.equal(countKeywordOccurrences("No match here.", "ROBOT"), 0);
});

test("countKeywordOccurrences: does not match when keyword is substring of larger word", () => {
  assert.equal(countKeywordOccurrences("We are using robots now.", "robot"), 0);
  assert.equal(countKeywordOccurrences("microbiology is fun.", "bio"), 0);
  assert.equal(countKeywordOccurrences("LAPTOPS are on sale.", "LAPTOP"), 0);
});

test("containsKeywordAsSubstring: detects substring in larger word", () => {
  assert.equal(containsKeywordAsSubstring("We built robots yesterday.", "robot"), true);
  assert.equal(containsKeywordAsSubstring("LAPTOPS are cheap.", "LAPTOP"), true);
  assert.equal(containsKeywordAsSubstring("A standalone robot arrived.", "robot"), false);
  assert.equal(containsKeywordAsSubstring("Nothing here.", "robot"), false);
});

// ── Unit Tests: Rule-by-rule Synthetic Puzzle Validation ───────────────────

test("Valid synthetic puzzle passes validation", () => {
  const puzzle = makeValidPuzzle();
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, true, result.errors.join("; "));
  assert.equal(result.errors.length, 0);
});

test("Rule 1: Rejects puzzle with incorrect message count", () => {
  const puzzle = makeValidPuzzle();
  puzzle.messages = puzzle.messages.slice(0, 59); // 59 messages
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("Rule 1") || e.includes("60 messages")));
});

test("Rule 2: Rejects missing or non-distinct keywords", () => {
  const missingKw1 = makeValidPuzzle({ keywords: { keyword1: "", keyword2: "BETA" } });
  assert.equal(validateSourcePuzzle(missingKw1).valid, false);

  const duplicateKw = makeValidPuzzle({ keywords: { keyword1: "ALPHA", keyword2: "alpha" } });
  const dupResult = validateSourcePuzzle(duplicateKw);
  assert.equal(dupResult.valid, false);
  assert.ok(dupResult.errors.some((e) => e.includes("Rule 2")));
});

test("Rule 3 & 4: Rejects extra or missing keyword occurrences", () => {
  // Extra occurrence of keyword1 in a non-target message
  const puzzle = makeValidPuzzle();
  puzzle.messages[0] = {
    ...puzzle.messages[0]!,
    text: "Here is an extra ALPHA in conversation.",
    word_count: 7,
  };
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("Rule 3") || e.includes("Rule 9")));
});

test("Rule 5: Rejects incorrect target count", () => {
  const puzzle = makeValidPuzzle();
  // Remove one target by marking it non-target
  puzzle.messages[3] = {
    ...puzzle.messages[3]!,
    target: false,
    keyword: null,
    text: "No keyword in this regular message here.",
    word_count: 7,
  };
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("Rule 5")));
});

test("Rule 6 & 7: Rejects uneven target distribution between keywords", () => {
  const puzzle = makeValidPuzzle();
  // Assign 4 targets to keyword1 and 2 to keyword2
  const targetIndices = puzzle.messages
    .map((m, idx) => (m.target ? idx : -1))
    .filter((idx) => idx !== -1);

  // targetIndices[1] was BETA, change to ALPHA
  puzzle.messages[targetIndices[1]!] = {
    ...puzzle.messages[targetIndices[1]!]!,
    keyword: "ALPHA",
    text: "I used ALPHA here.",
    word_count: 4,
  };
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("Rule 6") || e.includes("Rule 7")));
});

test("Rule 8: Rejects target message missing its assigned keyword", () => {
  const puzzle = makeValidPuzzle();
  const targetIdx = puzzle.messages.findIndex((m) => m.target);
  puzzle.messages[targetIdx] = {
    ...puzzle.messages[targetIdx]!,
    text: "No secret word here anymore.",
    word_count: 5,
  };
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("Rule 8")));
});

test("Rule 9: Rejects non-target message containing a keyword", () => {
  const puzzle = makeValidPuzzle();
  const nonTargetIdx = puzzle.messages.findIndex((m) => !m.target);
  puzzle.messages[nonTargetIdx] = {
    ...puzzle.messages[nonTargetIdx]!,
    text: "Sneaking in ALPHA accidentally into non target.",
    word_count: 7,
  };
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("Rule 9")));
});

test("Rule 10: Rejects target message with invalid word count (< 1 or > 9)", () => {
  const puzzle = makeValidPuzzle();
  const targetIdx = puzzle.messages.findIndex((m) => m.target);
  puzzle.messages[targetIdx] = {
    ...puzzle.messages[targetIdx]!,
    text: "One two three four five six seven eight nine ten ALPHA.",
    word_count: 11,
  };
  // Also adjust answer to match length so we isolate Rule 10
  puzzle.answer = "123456";
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("Rule 10")));
});

test("Rule 11: Rejects stored word_count mismatch with actual words", () => {
  const puzzle = makeValidPuzzle();
  puzzle.messages[0] = {
    ...puzzle.messages[0]!,
    word_count: 99, // Mismatched
  };
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("Rule 11")));
});

test("Rule 12: Rejects incorrect answer calculation (wrong word counts or reversed order)", () => {
  const puzzle = makeValidPuzzle();
  puzzle.answer = "999999"; // Completely wrong
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("Rule 12")));

  // Reversed order test
  const reversedPuzzle = makeValidPuzzle();
  reversedPuzzle.answer = reversedPuzzle.answer.split("").reverse().join("");
  if (reversedPuzzle.answer !== puzzle.answer) {
    const revResult = validateSourcePuzzle(reversedPuzzle);
    assert.equal(revResult.valid, false);
    assert.ok(revResult.errors.some((e) => e.includes("Rule 12")));
  }
});

test("Rule 13: Rejects answer that is not exactly six numeric digits", () => {
  const shortAnswer = makeValidPuzzle({ answer: "12345" });
  assert.equal(validateSourcePuzzle(shortAnswer).valid, false);

  const nonNumeric = makeValidPuzzle({ answer: "12345A" });
  assert.equal(validateSourcePuzzle(nonNumeric).valid, false);
});

test("Rule 14: Rejects duplicate message IDs", () => {
  const puzzle = makeValidPuzzle();
  puzzle.messages[1] = { ...puzzle.messages[1]!, id: puzzle.messages[0]!.id };
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("Rule 14")));
});

test("Rule 15: Rejects duplicate message text within a puzzle", () => {
  const puzzle = makeValidPuzzle();
  puzzle.messages[1] = {
    ...puzzle.messages[1]!,
    text: puzzle.messages[0]!.text,
    word_count: puzzle.messages[0]!.word_count,
  };
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("Rule 15")));
});

test("Rule 16: Rejects empty or whitespace-only message text", () => {
  const puzzle = makeValidPuzzle();
  puzzle.messages[1] = {
    ...puzzle.messages[1]!,
    text: "   ",
    word_count: 0,
  };
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("Rule 16")));
});

test("Rule 18: Rejects keyword appearing inside larger words (accidental substring)", () => {
  const puzzle = makeValidPuzzle();
  const nonTargetIdx = puzzle.messages.findIndex((m) => !m.target);
  puzzle.messages[nonTargetIdx] = {
    ...puzzle.messages[nonTargetIdx]!,
    text: "We tested the ALPHABETIC system today here.", // ALPHABETIC contains ALPHA
    word_count: 7,
  };
  const result = validateSourcePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("Rule 18")));
});

test("validateAllPuzzles detects duplicate puzzle IDs across batch", () => {
  const puzzle1 = makeValidPuzzle({ id: "P_DUP" });
  const puzzle2 = makeValidPuzzle({ id: "P_DUP" });
  const report = validateAllPuzzles([puzzle1, puzzle2]);
  assert.equal(report.validPuzzles, 0);
  assert.equal(report.invalidPuzzles, 2);
  assert.ok(report.results.every((r) => r.errors.some((e) => e.includes("Duplicate puzzle ID"))));
});

// ── Tests on Actual cipher_puzzles.json (100 Puzzles) ──────────────────────

test("Validate all 100 actual puzzles in cipher_puzzles.json", async () => {
  const raw = await readFile(cipherPuzzlesPath, "utf-8");
  const data = JSON.parse(raw) as { puzzles: SourcePuzzle[] };

  assert.equal(Array.isArray(data.puzzles), true);
  assert.equal(data.puzzles.length, 100, "Should contain exactly 100 puzzles");

  const report = validateAllPuzzles(data.puzzles);

  console.log(`\n    Actual dataset validation: ${report.validPuzzles}/${report.totalPuzzles} valid`);
  if (report.invalidPuzzles > 0) {
    console.log(`    Invalid puzzles (${report.invalidPuzzles}):`);
    for (const r of report.results.filter((res) => !res.valid)) {
      console.log(`      - ${r.puzzleId}: ${r.errors.join("; ")}`);
    }
  }

  assert.equal(report.totalPuzzles, 100);
  assert.ok(report.validPuzzles > 0, "At least some puzzles should be valid");
});

// ── Public / Private Separation and Leakage Prevention ─────────────────────

test("splitPublic preserves only id and text, removes all secret/target fields", () => {
  const puzzle = makeValidPuzzle();
  const publicData = splitPublic(puzzle);

  assert.equal(publicData.id, puzzle.id);
  assert.equal(publicData.messages.length, 60);

  // Check no private fields on public messages
  for (const msg of publicData.messages) {
    assert.equal(typeof msg.id, "number");
    assert.equal(typeof msg.text, "string");
    assert.equal((msg as unknown as Record<string, unknown>).target, undefined);
    assert.equal((msg as unknown as Record<string, unknown>).keyword, undefined);
    assert.equal((msg as unknown as Record<string, unknown>).word_count, undefined);
  }

  // Check no private fields at the root of public puzzle
  const rootRecord = publicData as unknown as Record<string, unknown>;
  assert.equal(rootRecord.keywords, undefined);
  assert.equal(rootRecord.answer, undefined);
  assert.equal(rootRecord.targets, undefined);
  assert.equal(rootRecord.validation, undefined);

  // JSON stringification check: secretCode/answer should NOT appear as a field
  const serialized = JSON.stringify(publicData);
  assert.equal(serialized.includes(`"answer"`), false);
  assert.equal(serialized.includes(`"keywords"`), false);
  assert.equal(serialized.includes(`"targets"`), false);
  assert.equal(serialized.includes(`"target"`), false);
  assert.equal(serialized.includes(`"word_count"`), false);
});

test("splitPrivate contains correct target metadata in display order", () => {
  const puzzle = makeValidPuzzle();
  const privateData = splitPrivate(puzzle);

  assert.equal(privateData.id, puzzle.id);
  assert.equal(privateData.keywords.keyword1, puzzle.keywords.keyword1);
  assert.equal(privateData.keywords.keyword2, puzzle.keywords.keyword2);
  assert.equal(privateData.answer, puzzle.answer);
  assert.equal(privateData.targets.length, 6);

  // Check target ordering (ascending message_id)
  for (let i = 0; i < privateData.targets.length - 1; i++) {
    assert.ok(
      privateData.targets[i]!.message_id < privateData.targets[i + 1]!.message_id,
      "Targets must be sorted in display order"
    );
  }

  // Check target structure
  for (const target of privateData.targets) {
    assert.equal(typeof target.message_id, "number");
    assert.equal(typeof target.keyword, "string");
    assert.equal(typeof target.word_count, "number");
  }
});

test("Public and Private puzzle pairings remain consistent", async () => {
  const raw = await readFile(cipherPuzzlesPath, "utf-8");
  const data = JSON.parse(raw) as { puzzles: SourcePuzzle[] };
  const report = validateAllPuzzles(data.puzzles);

  const validPuzzles = data.puzzles.filter((_, i) => report.results[i]!.valid);

  for (const puzzle of validPuzzles) {
    const pub = splitPublic(puzzle);
    const priv = splitPrivate(puzzle);

    assert.equal(pub.id, priv.id, "Public and private IDs must match");
    assert.equal(pub.messages.length, 60);
    assert.equal(priv.targets.length, 6);

    const pubMsgIds = new Set(pub.messages.map((m) => m.id));
    for (const target of priv.targets) {
      assert.ok(
        pubMsgIds.has(target.message_id),
        `Target message_id ${target.message_id} must exist in public messages`
      );
    }
  }
});
