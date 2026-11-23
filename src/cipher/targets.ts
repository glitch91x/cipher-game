import { pickOne, randomInteger } from "./random.js";
import type { TargetMessage } from "./types.js";

/**
 * Every template is authored for its exact whitespace-delimited word count.
 * Counts 1 and 2 are intentionally terse fragments; choose 3..9 for more
 * natural-sounding target sentences if desired.
 */
const TEMPLATES: Record<number, string[]> = {
  1: ["{K}."],
  2: ["Using {K}.", "About {K}."],
  3: ["I tested {K}.", "We discussed {K}.", "Try {K} now."] ,
  4: ["I tested {K} yesterday.", "We discussed {K} today.", "I recently found {K}."] ,
  5: ["I often use {K} today.", "We discussed {K} after class.", "My team uses {K} daily."] ,
  6: ["I often use {K} for projects.", "My small team likes {K} today.", "We regularly discuss {K} after class."] ,
  7: ["I often use {K} for my projects.", "My small team uses {K} for projects.", "We regularly discuss {K} during our meetings."] ,
  8: ["I often use {K} for my college projects.", "Our small team uses {K} for college projects.", "We regularly discuss {K} in weekly team meetings."] ,
  9: ["I often use {K} for my college design projects.", "Our small team regularly uses {K} for college projects.", "We regularly discuss {K} in our weekly team meetings."]
};

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function makeTargetSentence(keyword: string, count: number): string {
  const template = pickOne(TEMPLATES[count] ?? []);
  // Punctuation is attached after template expansion so it is not a word.
  return template.replace("{K}", keyword);
}

export function generateTargets(
  keywords: [string, string],
  occurrencesPerKeyword = 3,
  minWords = 1,
  maxWords = 9
): { targets: TargetMessage[]; code: string } {
  if (occurrencesPerKeyword !== 3) {
    throw new Error("This game configuration requires exactly 3 occurrences per keyword");
  }
  if (minWords < 1 || maxWords > 9 || minWords > maxWords) {
    throw new Error("Target word-count range must be within 1..9");
  }

  const raw: Omit<TargetMessage, "position">[] = [];
  const counts = Array.from({ length: occurrencesPerKeyword * 2 }, () =>
    randomInteger(minWords, maxWords)
  );

  // Alternate keywords in the hidden chronological sequence: A, B, A, B, A, B.
  for (let i = 0; i < counts.length; i++) {
    const keyword = keywords[i % 2];
    const text = makeTargetSentence(keyword, counts[i]!);
    raw.push({ text, keyword, expectedWordCount: counts[i]! });
  }

  // Defensive assertion: never let a bad template silently corrupt the answer.
  for (const target of raw) {
    const actual = countWords(target.text);
    if (actual !== target.expectedWordCount) {
      throw new Error(`Target template mismatch for ${target.keyword}: expected ${target.expectedWordCount}, got ${actual}: ${target.text}`);
    }
  }

  return {
    targets: raw.map((target, index) => ({ ...target, position: index + 1 })),
    code: counts.join("")
  };
}
