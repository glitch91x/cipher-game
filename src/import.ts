import "dotenv/config";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  type PublicPuzzle,
  type PrivatePuzzle,
  type SourcePuzzle,
  type ValidationReport,
  validateAllPuzzles,
  splitPublic,
  splitPrivate,
} from "./cipher/import-validator.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");

// ── CLI args ───────────────────────────────────────────────────────────
const strict = process.argv.includes("--strict");
const inputArg = process.argv.find((a) => a.startsWith("--input="));
const inputPath = resolve(projectRoot, inputArg ? inputArg.split("=")[1]! : "cipher_puzzles.json");

const reportPath = resolve(projectRoot, "puzzle-validation-report.json");
const publicPath = resolve(projectRoot, "puzzles_public.json");
const privatePath = resolve(projectRoot, "puzzles_private.json");

// ── Helpers ────────────────────────────────────────────────────────────
const DIVIDER = "═══════════════════════════════════════";

function printHeader(): void {
  console.log(`\n${DIVIDER}`);
  console.log("  Cipher Puzzle Import");
  console.log(DIVIDER);
}

function printFooter(): void {
  console.log(`\n${DIVIDER}\n`);
}

// ── Main ───────────────────────────────────────────────────────────────
let raw: string;
try {
  raw = await readFile(inputPath, "utf8");
} catch (err) {
  const code = (err as NodeJS.ErrnoException).code;
  if (code === "ENOENT") {
    console.error(`\n  ✗ Input file not found: ${inputPath}\n`);
    process.exit(1);
  }
  throw err;
}

const { puzzles } = JSON.parse(raw) as { puzzles: SourcePuzzle[] };
const report: ValidationReport = validateAllPuzzles(puzzles);

// Always write the validation report
await writeFile(reportPath, JSON.stringify(report, null, 2), "utf8");

const totalCount = report.results.length;
const validResults = report.results.filter((r) => r.valid);
const invalidResults = report.results.filter((r) => !r.valid);
const validCount = validResults.length;
const invalidCount = invalidResults.length;

// ── Strict-mode early exit ─────────────────────────────────────────────
if (strict && invalidCount > 0) {
  printHeader();
  console.log();
  console.log(`  Total puzzles:   ${totalCount}`);
  console.log(`  Valid puzzles:   ${validCount}`);
  console.log(`  Invalid puzzles: ${invalidCount}`);
  console.log();
  console.log("  ⚠ Invalid puzzles:");
  for (const r of invalidResults) {
    for (const err of r.errors) {
      console.log(`    ${r.puzzleId}: ${err}`);
    }
  }
  console.log();
  console.log("  ✗ Strict mode: aborting without producing output files.");
  console.log(`  Validation report: puzzle-validation-report.json`);
  printFooter();
  process.exit(1);
}

// ── Build public / private splits from valid puzzles ───────────────────
const validPuzzles = puzzles.filter((_, i) => report.results[i]!.valid);
const publicPuzzles: PublicPuzzle[] = validPuzzles.map(splitPublic);
const privatePuzzles: PrivatePuzzle[] = validPuzzles.map(splitPrivate);

await writeFile(publicPath, JSON.stringify({ puzzles: publicPuzzles }, null, 2), "utf8");
await writeFile(privatePath, JSON.stringify({ puzzles: privatePuzzles }, null, 2), "utf8");

// ── Terminal summary ───────────────────────────────────────────────────
printHeader();
console.log();
console.log(`  Total puzzles:   ${totalCount}`);
console.log(`  Valid puzzles:   ${validCount}`);
console.log(`  Invalid puzzles: ${invalidCount}`);
console.log();

if (invalidCount === 0) {
  console.log(`  ✓ All ${totalCount} puzzles passed validation.`);
} else {
  console.log("  ⚠ Invalid puzzles:");
  for (const r of invalidResults) {
    for (const err of r.errors) {
      console.log(`    ${r.puzzleId}: ${err}`);
    }
  }
  console.log();
  console.log(`  ⚠ ${invalidCount} invalid puzzle${invalidCount === 1 ? "" : "s"} excluded from production output.`);
}

console.log();
console.log(`  Public output:  puzzles_public.json`);
console.log(`  Private output: puzzles_private.json`);
console.log(`  Validation report: puzzle-validation-report.json`);
printFooter();
