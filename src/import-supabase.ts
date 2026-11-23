import "dotenv/config";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// ── Types ──────────────────────────────────────────────────────────

interface PublicMessage {
  id: number;
  text: string;
}

interface PublicPuzzle {
  id: string;
  messages: PublicMessage[];
}

interface PrivateTarget {
  message_id: number;
  keyword: string;
  word_count: number;
}

interface PrivatePuzzle {
  id: string;
  keywords: {
    keyword1: string;
    keyword2: string;
  };
  answer: string;
  targets: PrivateTarget[];
}

interface DbPuzzlePublic {
  id: string;
  messages: PublicMessage[];
}

interface DbPuzzlePrivate {
  puzzle_id: string;
  keyword_1: string;
  keyword_2: string;
  correct_answer: string;
  target_metadata: PrivateTarget[];
}

interface SupabaseClientLite {
  from(table: string): {
    upsert(
      values: unknown[],
      options?: { onConflict?: string; count?: "exact" }
    ): Promise<{ error: { message: string; code?: string; details?: string } | null; count: number | null }>;
  };
}

type CreateClientFn = (url: string, key: string, options?: Record<string, unknown>) => SupabaseClientLite;

// ── Helpers ────────────────────────────────────────────────────────

const BATCH_SIZE = 50;
const DIVIDER = "═══════════════════════════════════════";

function printHeader(): void {
  console.log(`\n${DIVIDER}`);
  console.log("  Supabase Puzzle Import");
  console.log(DIVIDER);
}

function printFooter(): void {
  console.log(`\n${DIVIDER}\n`);
}

function chunk<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

function parsePublicFile(filePath: string): PublicPuzzle[] {
  const raw = readFileSync(filePath, "utf-8");
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed)) {
    return parsed as PublicPuzzle[];
  }
  if (parsed && Array.isArray(parsed.puzzles)) {
    return parsed.puzzles as PublicPuzzle[];
  }
  throw new Error(`Invalid format in ${filePath}: expected an array or an object with a "puzzles" array.`);
}

function parsePrivateFile(filePath: string): PrivatePuzzle[] {
  const raw = readFileSync(filePath, "utf-8");
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed)) {
    return parsed as PrivatePuzzle[];
  }
  if (parsed && Array.isArray(parsed.puzzles)) {
    return parsed.puzzles as PrivatePuzzle[];
  }
  throw new Error(`Invalid format in ${filePath}: expected an array or an object with a "puzzles" array.`);
}

// ── Main ───────────────────────────────────────────────────────────

async function main(): Promise<void> {
  printHeader();

  // 1. Validate environment variables
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error("  ✗ Missing required environment variables.\n");
    console.error("  Set the following in your environment or .env file:\n");
    console.error("    SUPABASE_URL=https://your-project.supabase.co");
    console.error("    SUPABASE_SERVICE_ROLE_KEY=eyJ...\n");
    console.error("  Find these in your Supabase dashboard:");
    console.error("    Project Settings → API → Project URL / service_role key\n");
    process.exit(1);
  }

  // 2. Dynamically import Supabase client (may not be installed in dev environments)
  let createClient: CreateClientFn;
  try {
    const supabasePkg = "@supabase/supabase-js";
    const mod = (await import(supabasePkg)) as { createClient: CreateClientFn };
    createClient = mod.createClient;
  } catch {
    console.error("  ✗ @supabase/supabase-js is not installed.\n");
    console.error("  Install it using:\n");
    console.error("    npm install @supabase/supabase-js\n");
    process.exit(1);
  }

  // 3. Read JSON files
  const publicPath = resolve("puzzles_public.json");
  const privatePath = resolve("puzzles_private.json");

  let publicPuzzles: PublicPuzzle[];
  let privatePuzzles: PrivatePuzzle[];

  try {
    publicPuzzles = parsePublicFile(publicPath);
    console.log(`  Reading puzzles_public.json... ${publicPuzzles.length} puzzles`);
  } catch (err) {
    console.error(`  ✗ Failed to read ${publicPath}`);
    console.error(`    ${err instanceof Error ? err.message : String(err)}\n`);
    console.error("  Make sure you have run the puzzle import step first:");
    console.error("    npm run generate:import\n");
    process.exit(1);
  }

  try {
    privatePuzzles = parsePrivateFile(privatePath);
    console.log(`  Reading puzzles_private.json... ${privatePuzzles.length} puzzles`);
  } catch (err) {
    console.error(`  ✗ Failed to read ${privatePath}`);
    console.error(`    ${err instanceof Error ? err.message : String(err)}\n`);
    console.error("  Make sure you have run the puzzle import step first:");
    console.error("    npm run generate:import\n");
    process.exit(1);
  }

  // 4. Validate public/private pairing (bidirectional check)
  const publicIds = new Set(publicPuzzles.map((p) => p.id));
  const privateIds = new Set(privatePuzzles.map((p) => p.id));

  const missingPrivate = publicPuzzles.filter((p) => !privateIds.has(p.id));
  const missingPublic = privatePuzzles.filter((p) => !publicIds.has(p.id));

  if (missingPrivate.length > 0 || missingPublic.length > 0) {
    console.error("\n  ✗ Public/private puzzle mismatch!\n");
    if (missingPrivate.length > 0) {
      console.error(`    ${missingPrivate.length} public puzzle(s) have no matching private entry:`);
      missingPrivate.slice(0, 5).forEach((p) => console.error(`      - ${p.id}`));
      if (missingPrivate.length > 5) console.error(`      ... and ${missingPrivate.length - 5} more`);
    }
    if (missingPublic.length > 0) {
      console.error(`    ${missingPublic.length} private puzzle(s) have no matching public entry:`);
      missingPublic.slice(0, 5).forEach((p) => console.error(`      - ${p.id}`));
      if (missingPublic.length > 5) console.error(`      ... and ${missingPublic.length - 5} more`);
    }
    console.error("");
    process.exit(1);
  }

  console.log("  ✓ All public/private pairs matched.\n");

  // 5. Create Supabase client with service role (bypasses RLS)
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 6. Map to database records
  const dbPublicRecords: DbPuzzlePublic[] = publicPuzzles.map((p) => ({
    id: p.id,
    messages: p.messages,
  }));

  const dbPrivateRecords: DbPuzzlePrivate[] = privatePuzzles.map((p) => ({
    puzzle_id: p.id,
    keyword_1: p.keywords.keyword1,
    keyword_2: p.keywords.keyword2,
    correct_answer: p.answer,
    target_metadata: p.targets,
  }));

  // 7. Import public puzzles (parent table first due to foreign key)
  console.log("  Importing to Supabase...");

  let publicUpserted = 0;
  const publicBatches = chunk(dbPublicRecords, BATCH_SIZE);

  for (const batch of publicBatches) {
    const { error, count } = await supabase
      .from("puzzles_public")
      .upsert(batch, { onConflict: "id", count: "exact" });

    if (error) {
      console.error(`  ✗ puzzles_public upsert failed: ${error.message}`);
      console.error(`    Code: ${error.code}, Details: ${error.details ?? "none"}\n`);
      process.exit(1);
    }
    publicUpserted += count ?? batch.length;
  }

  console.log(`  ✓ puzzles_public: ${publicUpserted} upserted`);

  // 8. Import private puzzles (child table, after parent)
  let privateUpserted = 0;
  const privateBatches = chunk(dbPrivateRecords, BATCH_SIZE);

  for (const batch of privateBatches) {
    const { error, count } = await supabase
      .from("puzzles_private")
      .upsert(batch, { onConflict: "puzzle_id", count: "exact" });

    if (error) {
      console.error(`  ✗ puzzles_private upsert failed: ${error.message}`);
      console.error(`    Code: ${error.code}, Details: ${error.details ?? "none"}\n`);
      process.exit(1);
    }
    privateUpserted += count ?? batch.length;
  }

  console.log(`  ✓ puzzles_private: ${privateUpserted} upserted`);

  printFooter();
  console.log("  Import complete.\n");
}

main().catch((err: unknown) => {
  console.error("\n  ✗ Unexpected error during import:\n");
  console.error(`    ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
