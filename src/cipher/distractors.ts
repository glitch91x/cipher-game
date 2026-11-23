import { pickOne, randomInteger } from "./random.js";

const SUBJECTS = [
  "The student", "My friend", "Our teacher", "The team", "A researcher",
  "My brother", "The engineer", "Our neighbor", "A designer", "The club"
];
const VERBS = [
  "reviewed", "finished", "discussed", "organized", "repaired",
  "prepared", "explored", "noticed", "planned", "shared", "tested", "started"
];
const OBJECTS = [
  "the project notes", "a new schedule", "the meeting details", "some useful ideas",
  "the final report", "a weekend plan", "the workshop materials", "the latest update",
  "a collection of books", "the presentation slides", "the research results",
  "a simple experiment", "the class assignment", "the event poster", "the travel plans",
  "a difficult question", "the old photographs", "the design changes", "the practice questions",
  "a helpful tutorial", "the project deadline", "the team discussion", "the morning news",
  "the campus notice"
];
const ENDINGS = [
  "before lunch", "after class", "this morning", "with great care", "during the break",
  "for next week", "at the library", "without any trouble", "a little earlier", "for the team"
];

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function containsKeyword(text: string, keywords: readonly string[]): boolean {
  const normalized = text.toLocaleLowerCase();
  return keywords.some((keyword) => normalized.includes(keyword.toLocaleLowerCase()));
}

/**
 * Local filler generator for a runnable first milestone. Replace this module
 * with the OpenAI distractor generator later; keep the same return contract.
 */
export function generateDistractors(
  count: number,
  keywords: readonly string[],
  minWords = 1,
  maxWords = 9
): string[] {
  const results = new Set<string>();
  const maxTries = count * 100;

  for (let attempt = 0; results.size < count && attempt < maxTries; attempt++) {
    const subject = pickOne(SUBJECTS);
    const verb = pickOne(VERBS);
    const object = pickOne(OBJECTS);
    const ending = pickOne(ENDINGS);
    const candidates = [
      `${subject} ${verb} ${object}.`,
      `${subject} ${verb} ${object} ${ending}.`,
      `${subject} ${verb} ${object} today.`
    ];
    const candidate = pickOne(candidates);
    const words = countWords(candidate);

    if (words < minWords || words > maxWords) continue;
    if (containsKeyword(candidate, keywords)) continue;
    results.add(candidate);
  }

  if (results.size !== count) {
    throw new Error(`Could only generate ${results.size} of ${count} unique distractor messages`);
  }

  return [...results];
}
