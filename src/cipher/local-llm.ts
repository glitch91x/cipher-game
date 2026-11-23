import { env, pipeline } from "@huggingface/transformers";
import { countWords } from "./validator.js";
import type { CipherConfig } from "./types.js";

const DEFAULT_MODEL = "HuggingFaceTB/SmolLM2-1.7B-Instruct";
type ChatMessage = { role: "system" | "user"; content: string };
type ConversationOptions = {
  model?: string;
  batchSize?: number;
  maxAttemptsPerBatch?: number;
  context?: string[];
};
type TextGenerator = (
  messages: ChatMessage[],
  options: Record<string, unknown>
) => Promise<Array<{ generated_text?: string | Array<{ role?: string; content?: string }> }>>;

let generatorPromise: Promise<TextGenerator> | undefined;

function getModelId(options: ConversationOptions): string {
  return options.model ?? process.env.HF_MODEL ?? DEFAULT_MODEL;
}

async function getGenerator(model: string): Promise<TextGenerator> {
  if (!generatorPromise) {
    env.cacheDir = process.env.HF_CACHE_DIR ?? "./.cache/huggingface";
    // The first run downloads the model. Inference after that is local.
    generatorPromise = (async () => {
      const loaded = await pipeline("text-generation", model, {
        device: "cpu",
        dtype: "q4"
      });
      return loaded as unknown as TextGenerator;
    })();
  }
  return generatorPromise;
}

function extractText(
  result: Array<{ generated_text?: string | Array<{ role?: string; content?: string }> }>
): string {
  const generated = result[0]?.generated_text;
  if (typeof generated === "string") return generated;
  if (Array.isArray(generated)) {
    const last = generated.at(-1);
    return typeof last?.content === "string" ? last.content : "";
  }
  return "";
}

function cleanLine(line: string): string {
  return line
    .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "")
    .replace(/^\s*(?:person\s*[ab]|[ab])\s*:\s*/i, "")
    .replace(/^["'“”]+|["'“”]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function hasKeyword(text: string, keywords: readonly string[]): boolean {
  return keywords.some((keyword) => {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|\\W)${escaped}(?=$|\\W)`, "i").test(text);
  });
}

function normalizeKey(text: string): string {
  return text.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function parseLines(text: string): string[] {
  return text.split(/\r?\n/).map(cleanLine).filter(Boolean);
}

/**
 * Generates ordinary dialogue only. TypeScript remains responsible for all
 * target messages, keyword selection, target positions, and the answer.
 *
 * The returned context lets the caller insert TypeScript-authored target
 * messages between dialogue batches and then continue the conversation.
 */
export async function generateLocalLLMDistractors(
  count: number,
  keywords: readonly string[],
  config: Pick<CipherConfig, "minWords" | "maxWords">,
  options: ConversationOptions = {}
): Promise<{ messages: string[]; context: string[] }> {
  if (count < 0) throw new Error("Distractor count cannot be negative");
  const context = [...(options.context ?? [])];
  if (count === 0) return { messages: [], context };

  const model = getModelId(options);
  const generator = await getGenerator(model);
  const batchSize = options.batchSize ?? 8;
  const maxAttempts = options.maxAttemptsPerBatch ?? 5;
  const accepted: string[] = [];
  const seen = new Set<string>(context.map(normalizeKey));

  while (accepted.length < count) {
    const remaining = count - accepted.length;
    const requested = Math.min(batchSize, remaining);
    let batchAccepted = 0;

    for (let attempt = 1; attempt <= maxAttempts && batchAccepted < requested; attempt++) {
      const needed = requested - batchAccepted;
      const transcript = context.slice(-10).map((message, index) => {
        const speaker = index % 2 === 0 ? "Alex" : "Sam";
        return `${speaker}: ${message}`;
      }).join("\n");

      const systemPrompt = [
        "You are writing a realistic, casual text conversation between two friends.",
        "Continue the conversation naturally from the supplied transcript.",
        "Write short, varied, ordinary chat utterances. Topics can include college, food, plans, hobbies, travel, music, projects, and daily life.",
        "Do not write riddles, clues, puzzles, codes, explanations, or narration.",
        `Each utterance must contain ${config.minWords} to ${config.maxWords} whitespace-separated words.`,
        "Return exactly the requested number of utterances, one utterance per line.",
        "Alternate naturally between Alex and Sam, but do not include speaker names, numbering, bullets, or quotation marks.",
        "Do not mention, quote, spell, or use any of the forbidden words, including as a standalone word.",
        `Forbidden words: ${keywords.join(", ")}.`,
        "Keep every line self-contained and suitable as one chat bubble."
      ].join(" ");

      const userPrompt = [
        transcript ? `Recent conversation:\n${transcript}` : "Start a new conversation between Alex and Sam.",
        `\nWrite exactly ${needed} next chat messages, one per line. Return only the messages.`
      ].join("\n");

      const output = await generator(
        [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        {
          max_new_tokens: Math.max(80, needed * 24),
          temperature: 0.85,
          top_p: 0.92,
          do_sample: true,
          repetition_penalty: 1.12
        }
      );

      const lines = parseLines(extractText(output));
      for (const message of lines) {
        const words = countWords(message);
        if (words < config.minWords || words > config.maxWords) continue;
        if (hasKeyword(message, keywords)) continue;
        const key = normalizeKey(message);
        if (!key || seen.has(key)) continue;

        seen.add(key);
        accepted.push(message);
        context.push(message);
        batchAccepted++;
        if (batchAccepted === requested || accepted.length === count) break;
      }
    }

    if (batchAccepted < requested) {
      throw new Error(
        `SmolLM2 produced only ${accepted.length} of ${count} valid ordinary messages. ` +
        "Try generating again, or use the offline template generator."
      );
    }
  }

  return { messages: accepted, context };
}
