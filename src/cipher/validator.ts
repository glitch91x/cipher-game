import type { PublicMessage, TargetMessage, ValidationResult } from "./types.js";

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function containsKeyword(text: string, keyword: string): boolean {
  // Match keyword as a complete token, ignoring case and surrounding punctuation.
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|\\W)${escaped}(?=$|\\W)`, "i").test(text);
}

export function validatePuzzle(
  messages: PublicMessage[],
  targets: TargetMessage[],
  keywords: [string, string],
  expectedTotal = 60,
  minWords = 1,
  maxWords = 9
): ValidationResult {
  const errors: string[] = [];

  if (messages.length !== expectedTotal) errors.push(`Expected ${expectedTotal} messages; received ${messages.length}`);
  if (targets.length !== 6) errors.push(`Expected 6 target messages; received ${targets.length}`);

  const positions = messages.map((message) => message.position);
  if (new Set(positions).size !== messages.length) errors.push("Message positions are not unique");
  if (positions.some((position) => !Number.isInteger(position) || position < 1 || position > expectedTotal)) {
    errors.push("Message positions must be integers within the configured range");
  }

  for (const message of messages) {
    const words = countWords(message.text);
    if (words < minWords || words > maxWords) {
      errors.push(`Message ${message.position} has ${words} words; allowed range is ${minWords}..${maxWords}`);
    }
  }

  for (const keyword of keywords) {
    const occurrences = messages.filter((message) => containsKeyword(message.text, keyword)).length;
    if (occurrences !== 3) errors.push(`Keyword "${keyword}" appears in ${occurrences} messages; expected 3`);
  }

  const targetPositions = targets.map((target) => target.position);
  if (new Set(targetPositions).size !== targets.length) errors.push("Target positions are not unique");

  for (const target of targets) {
    const located = messages.find((message) => message.position === target.position);
    if (!located || located.text !== target.text) errors.push(`Target message does not match its recorded position: ${target.position}`);
    if (countWords(target.text) !== target.expectedWordCount) errors.push(`Target word count mismatch: ${target.text}`);
    if (!keywords.includes(target.keyword as typeof keywords[number])) errors.push(`Unknown target keyword: ${target.keyword}`);
    if (!containsKeyword(target.text, target.keyword)) errors.push(`Target does not contain its assigned keyword: ${target.text}`);
  }

  const targetCounts = keywords.map((keyword) =>
    targets.filter((target) => target.keyword.toLowerCase() === keyword.toLowerCase()).length
  );
  if (targetCounts.some((value) => value !== 3)) errors.push("Target distribution must be 3 occurrences per keyword");

  return { valid: errors.length === 0, errors };
}
