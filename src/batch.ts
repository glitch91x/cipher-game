import "dotenv/config";
import { writeFile } from "node:fs/promises";
import { generatePuzzleWithLocalLLM } from "./cipher/generate.js";

const countArg = process.argv.find((argument) => argument.startsWith("--count="));
const count = countArg ? Number(countArg.split("=")[1]) : 10;
if (!Number.isInteger(count) || count < 1 || count > 1000) {
  throw new Error("--count must be an integer between 1 and 1000");
}

const publicPuzzles: Array<{ id: string; messages: Array<{ position: number; text: string }> }> = [];
const privatePuzzles: Array<{ id: string; keywords: [string, string]; secretCode: string; targets: unknown[] }> = [];

console.log(`Pre-generating ${count} puzzles with local SmolLM2...`);
for (let index = 0; index < count; index++) {
  const puzzle = await generatePuzzleWithLocalLLM();
  publicPuzzles.push({ id: puzzle.id, messages: puzzle.messages });
  privatePuzzles.push({
    id: puzzle.id,
    keywords: puzzle.keywords,
    secretCode: puzzle.secretCode,
    targets: puzzle.targets
  });
  console.log(`Generated ${index + 1}/${count}: ${puzzle.id}`);
}

await writeFile("generated-puzzles-public.json", JSON.stringify(publicPuzzles, null, 2), "utf8");
await writeFile("generated-puzzles-private.json", JSON.stringify(privatePuzzles, null, 2), "utf8");
console.log("\nSaved player-safe messages and private answer metadata separately.");
console.log("Never expose generated-puzzles-private.json to players or commit it to a public repository.");
