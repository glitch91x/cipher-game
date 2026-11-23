import { chooseKeywords } from "./keywords.js";
import { generateDistractors } from "./distractors.js";
import { generateLocalLLMDistractors } from "./local-llm.js";
import { createId, shuffle } from "./random.js";
import { generateTargets } from "./targets.js";
import { validatePuzzle } from "./validator.js";
import type { CipherConfig, GeneratedPuzzle, PublicMessage, TargetMessage } from "./types.js";

export const DEFAULT_CONFIG: CipherConfig = {
  totalMessages: 60,
  keywordOccurrences: 3,
  minWords: 1,
  maxWords: 9
};

type PuzzleItem = { text: string; targetIndex: number | null };

function validateConfig(config: CipherConfig): void {
  if (config.totalMessages !== 60) throw new Error("This game currently requires exactly 60 messages");
  if (config.keywordOccurrences !== 3) throw new Error("This game currently requires 3 occurrences per keyword");
  if (config.minWords < 1 || config.maxWords > 9 || config.minWords > config.maxWords) {
    throw new Error("Word-count range must be within 1..9");
  }
}

function buildPuzzle(
  config: CipherConfig,
  keywords: [string, string],
  targets: TargetMessage[],
  items: PuzzleItem[]
): GeneratedPuzzle {
  const messages: PublicMessage[] = items.map((item, index) => ({
    position: index + 1,
    text: item.text
  }));

  const positionedTargets = items.flatMap((item, index) => {
    if (item.targetIndex === null) return [];
    const target = targets[item.targetIndex]!;
    return [{ ...target, position: index + 1 }];
  }).sort((a, b) => a.position - b.position);

  const validation = validatePuzzle(
    messages,
    positionedTargets,
    keywords,
    config.totalMessages,
    config.minWords,
    config.maxWords
  );
  if (!validation.valid) {
    throw new Error(`Generated puzzle failed validation:\n${validation.errors.join("\n")}`);
  }
  const ordinaryKeys = items
    .filter((item) => item.targetIndex === null)
    .map((item) => item.text.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim());
  if (new Set(ordinaryKeys).size !== ordinaryKeys.length) {
    throw new Error("Generated puzzle contains duplicate ordinary messages");
  }

  const secretCode = positionedTargets.map((target) => String(target.expectedWordCount)).join("");
  return { id: createId(), keywords, messages, secretCode, targets: positionedTargets };
}

function assemblePuzzle(
  config: CipherConfig,
  keywords: [string, string],
  targets: TargetMessage[],
  distractors: string[]
): GeneratedPuzzle {
  const combined: PuzzleItem[] = [
    ...targets.map((target, targetIndex) => ({ text: target.text, targetIndex })),
    ...distractors.map((text) => ({ text, targetIndex: null }))
  ];
  return buildPuzzle(config, keywords, targets, shuffle(combined));
}

/**
 * Generate dialogue in order, inserting TypeScript-authored targets at random
 * positions. Each target is included in the next LLM prompt as context.
 */
async function assembleConversationalPuzzle(
  config: CipherConfig,
  keywords: [string, string],
  targets: TargetMessage[],
  model?: string
): Promise<GeneratedPuzzle> {
  const total = config.totalMessages;
  const targetSlots = new Set(shuffle(Array.from({ length: total }, (_, index) => index)).slice(0, targets.length));
  const items: PuzzleItem[] = [];
  let targetIndex = 0;
  let context: string[] = [];

  while (items.length < total) {
    if (targetSlots.has(items.length)) {
      const target = targets[targetIndex]!;
      items.push({ text: target.text, targetIndex });
      context = [...context, target.text].slice(-10);
      targetIndex++;
      continue;
    }

    let runLength = 0;
    while (items.length + runLength < total && !targetSlots.has(items.length + runLength)) {
      runLength++;
    }

    const generated = await generateLocalLLMDistractors(
      runLength,
      keywords,
      config,
      { context, ...(model ? { model } : {}) }
    );
    for (const text of generated.messages) items.push({ text, targetIndex: null });
    context = generated.context;
  }

  return buildPuzzle(config, keywords, targets, items);
}

function generateCore(config: CipherConfig) {
  validateConfig(config);
  const keywords = chooseKeywords();
  const { targets } = generateTargets(keywords, config.keywordOccurrences, config.minWords, config.maxWords);
  return { keywords, targets };
}

/** Generate a complete puzzle using local template distractors (offline fallback). */
export function generatePuzzle(config: CipherConfig = DEFAULT_CONFIG): GeneratedPuzzle {
  const { keywords, targets } = generateCore(config);
  const distractors = generateDistractors(
    config.totalMessages - targets.length,
    keywords,
    config.minWords,
    config.maxWords
  );
  return assemblePuzzle(config, keywords, targets, distractors);
}

/** Generate a conversational puzzle with local SmolLM2 inference. */
export async function generatePuzzleWithLocalLLM(
  config: CipherConfig = DEFAULT_CONFIG,
  options: { model?: string } = {}
): Promise<GeneratedPuzzle> {
  const { keywords, targets } = generateCore(config);
  return assembleConversationalPuzzle(config, keywords, targets, options.model);
}
