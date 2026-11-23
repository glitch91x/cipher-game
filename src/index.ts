import "dotenv/config";
import { writeFile } from "node:fs/promises";
import { generatePuzzle, generatePuzzleWithLocalLLM } from "./cipher/generate.js";
import { validatePuzzle } from "./cipher/validator.js";

const useLLM = process.argv.includes("--llm");
console.log(useLLM
  ? "\nLoading SmolLM2 locally. First run downloads model weights; later runs use the local cache.\n"
  : "\nUsing offline template message generation.\n");

const puzzle = useLLM ? await generatePuzzleWithLocalLLM() : generatePuzzle();
const validation = validatePuzzle(puzzle.messages, puzzle.targets, puzzle.keywords);

console.log("\n=== CIPHER ENGINE: GENERATED PUZZLE ===\n");
console.log(`Puzzle ID: ${puzzle.id}`);
console.log(`Message generator: ${useLLM ? "Hugging Face SmolLM2 (local inference)" : "Local templates"}`);
console.log(`Keywords (ADMIN ONLY): ${puzzle.keywords.join(" + ")}`);
console.log(`Secret code (ADMIN ONLY): ${puzzle.secretCode}`);
console.log(`Validation: ${validation.valid ? "PASS" : "FAIL"}`);

console.log("\n--- PLAYER VIEW: 60 MESSAGES ---\n");
for (const message of puzzle.messages) {
  console.log(`${String(message.position).padStart(2, "0")}. ${message.text}`);
}

console.log("\n--- ADMIN DEBUG VIEW: HIDDEN TARGETS ---\n");
for (const target of puzzle.targets) {
  console.log(`${String(target.position).padStart(2, "0")}. [${target.keyword}] ${target.text} (${target.expectedWordCount} words)`);
}

// Development-only artifact. It contains the answer and must never be served to players.
const debugOutput = {
  id: puzzle.id,
  keywords: puzzle.keywords,
  secretCode: puzzle.secretCode,
  messages: puzzle.messages,
  targets: puzzle.targets,
  validation
};
await writeFile("cipher-debug.json", JSON.stringify(debugOutput, null, 2), "utf8");
console.log("\nSaved private debug output to cipher-debug.json");
console.log("Never expose cipher-debug.json, keywords, targets, or secretCode to players.\n");
