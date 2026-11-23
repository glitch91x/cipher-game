# Cipher Engine — Pre-Generated Puzzles & Supabase Integration

A standalone engine and database preparation pipeline for the 60-message cipher game. The engine validates pre-generated cipher puzzles, separates public gameplay content from private secret solutions, and prepares the data for secure import into Supabase with server-authoritative Row Level Security (RLS).

---

## 1. Project Architecture

The architecture separates player-facing dialogue from server-side puzzle validation and secrets:

```
┌────────────────────────────────────────────────────────┐
│                   cipher_puzzles.json                  │
│                (100 Pre-Generated Puzzles)             │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼
              ┌───────────────────────────┐
              │  src/cipher/import-       │
              │  validator.ts             │
              │  (18 Independent Rules)   │
              └─────────────┬─────────────┘
                            │
             ┌──────────────┴──────────────┐
             ▼                             ▼
┌─────────────────────────┐   ┌──────────────────────────┐
│   puzzles_public.json   │   │   puzzles_private.json   │
│ • Puzzle ID             │   │ • Puzzle ID              │
│ • 60 Messages (id, text)│   │ • 2 Secret Keywords      │
│ • ZERO solution leakage │   │ • 6-Digit String Answer  │
└────────────┬────────────┘   │ • Target Metadata        │
             │                └────────────┬─────────────┘
             │ (Parent table)              │ (Child table, FK)
             ▼                             ▼
┌─────────────────────────┐   ┌──────────────────────────┐
│   Supabase Table:       │   │   Supabase Table:        │
│   puzzles_public        │   │   puzzles_private        │
│   (RLS: Read by Auth)   │   │   (RLS: Service Role Only│
└─────────────────────────┘   └──────────────────────────┘
```

### Core Design Principles
- **No LLM Dependency in Production**: Puzzles are pre-generated, eliminating SmolLM2 inference delays, model downloading, and non-deterministic text generation during gameplay.
- **Server-Authoritative Validation**: The 6-digit answer, target positions, and secret keywords are strictly stored in `puzzles_private` and accessed only by trusted server code (e.g. backend API routes or Supabase Edge Functions using the service role key).
- **Strict Data Segregation**: Public puzzle files and tables contain only message IDs and text. Target flags, word counts, and answers are stripped completely.
- **Optional Local LLM Generator Preserved**: The SmolLM2 local generator (`npm run generate:llm`) and template fallback (`npm run generate`) remain available as developer tools for generating new raw puzzle sets.

---

## 2. How to Add or Replace Source Puzzles

1. Place your pre-generated puzzle JSON file at the project root as `cipher_puzzles.json` (or pass a custom path with `--input=<path>`).
2. The JSON schema must adhere to:
   ```json
   {
     "puzzles": [
       {
         "id": "P001",
         "keywords": {
           "keyword1": "LAPTOP",
           "keyword2": "CHARGER"
         },
         "messages": [
           {
             "id": 1,
             "text": "Morning! Did you sleep at all?",
             "target": false,
             "keyword": null,
             "word_count": 6
           },
           {
             "id": 4,
             "text": "My LAPTOP died during the lecture.",
             "target": true,
             "keyword": "LAPTOP",
             "word_count": 6
           }
         ],
         "answer": "686777",
         "validation": {
           "message_count": 60,
           "keyword1_occurrences": 3,
           "keyword2_occurrences": 3,
           "target_count": 6,
           "valid": true
         }
       }
     ]
   }
   ```
3. Run the validation and import command (see sections below).

---

## 3. How to Validate Puzzles

The import validator (`src/cipher/import-validator.ts`) independently verifies every puzzle against 18 strict rules without trusting the AI-generated `validation.valid` field:

1. Exactly 60 messages.
2. Exactly 2 non-empty, distinct keywords.
3. Exactly 3 occurrences of `keyword1` across all messages (case-insensitive whole-token matching).
4. Exactly 3 occurrences of `keyword2` across all messages.
5. Exactly 6 target messages (`target === true`).
6. Exactly 3 target messages assigned to `keyword1`.
7. Exactly 3 target messages assigned to `keyword2`.
8. Every target message contains its assigned keyword exactly once.
9. No non-target message contains either keyword.
10. Every target message has between 1 and 9 whitespace-separated words.
11. The stored `word_count` matches the actual whitespace-separated word count.
12. The six-digit answer matches the word counts of target messages in their displayed order (message id order).
13. The answer is exactly six numeric digits and treated as a string (preserving any leading zeros).
14. No duplicate message IDs within a puzzle.
15. No duplicate message texts within a puzzle.
16. All messages have valid, non-empty text after trimming.
17. Puzzle IDs are unique across the dataset and non-empty.
18. No unexpected keyword occurrences due to casing, punctuation, or accidental substring matches (e.g. "STAGE" inside "backstage").

### Validation Matching Policy
- **Whole-Token Match**: Text is split by whitespace into tokens, then leading and trailing punctuation (`^[^\w]+` and `[^\w]+$`) is stripped before case-insensitive comparison.
- **Substring Match Detection**: If a keyword appears embedded inside a larger token (e.g. `LAPTOPS` containing `LAPTOP`), Rule 18 flags it so keywords cannot be unintentionally masked.

---

## 4. How to Generate Public/Private JSON Files

Run the import workflow in Windows PowerShell:

```powershell
npm run generate:import
```

This reads `cipher_puzzles.json`, independently recalculates validation for all 100 puzzles, and produces:

- `puzzle-validation-report.json`: Contains full audit metrics, total puzzles, valid count, invalid count, and specific error messages per invalid puzzle.
- `puzzles_public.json`: Contains only valid puzzles with stripped messages (`id` and `text` only).
- `puzzles_private.json`: Contains server-side records (`id`, `keywords`, string `answer`, and sorted `targets`).

### Strict Mode

If you require 100% of puzzles to be valid before generating any production files, pass `--strict`:

```powershell
npm run generate:import -- --strict
```

If even one puzzle fails validation, strict mode aborts with exit code `1`, prints the detailed failure log, and writes `puzzle-validation-report.json` without emitting `puzzles_public.json` or `puzzles_private.json`.

---

## 5. How to Configure Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Retrieve your project credentials from **Project Settings → API**:
   - **Project URL** (e.g., `https://xyzcompany.supabase.co`)
   - **service_role secret key** (bypasses Row Level Security for administrative scripts)
3. Configure your local `.env` file:

```powershell
# In PowerShell:
Copy-Item .env.example .env
```

Add your credentials to `.env`:

```dotenv
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

> [!CAUTION]
> Never commit `.env` or expose the `SUPABASE_SERVICE_ROLE_KEY` to client-side code, frontend bundles, or public repositories.

---

## 6. How to Execute SQL Migrations

The database migration file is located at:
`supabase/migrations/001_create_puzzle_tables.sql`

It creates three tables:
1. `puzzles_public`: Stores public messages as `jsonb` keyed by `id`.
2. `puzzles_private`: Stores secret keywords, 6-digit answer, and target metadata with a foreign key referencing `puzzles_public(id) ON DELETE CASCADE`.
3. `game_attempts`: Tracks player attempts with unique constraint `UNIQUE(user_id, puzzle_id)` to enforce one attempt per player per puzzle.

### Option A: Via Supabase Web Dashboard
1. Go to your Supabase project dashboard.
2. Click **SQL Editor** in the left sidebar.
3. Click **New query**.
4. Paste the entire contents of `supabase/migrations/001_create_puzzle_tables.sql`.
5. Click **Run**.

### Option B: Via Supabase CLI
```powershell
supabase db push
# or run against a remote database:
supabase db execute --file supabase/migrations/001_create_puzzle_tables.sql
```

---

## 7. How to Import Puzzles into Supabase

After running `npm run generate:import` and executing the SQL migration:

1. Ensure `@supabase/supabase-js` is installed in your project:
   ```powershell
   npm install @supabase/supabase-js
   ```

2. Run the Supabase import command:
   ```powershell
   npm run import:supabase
   ```

The script:
- Verifies that `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are present.
- Reads `puzzles_public.json` and `puzzles_private.json`.
- Confirms bidirectional 1-to-1 matching across public and private puzzle IDs.
- Performs batched `upsert` queries (chunks of 50) using `onConflict` to enable safe re-running without duplication.
- Inserts `puzzles_public` records first, followed by `puzzles_private` records.

---

## 8. How Public and Private Data Are Protected

| Asset | Access Level | Protection Mechanism |
|---|---|---|
| `puzzles_public.json` | Public / Client | Contains only `{ id, messages: [{ id, text }] }`. All target flags, word counts, keywords, and answers are stripped. |
| `puzzles_private.json` | Trusted Server Only | Kept in `.gitignore`. Excluded from client bundles and web asset directories. |
| Table `puzzles_public` | Authenticated Players | Row Level Security policy `puzzles_public_select` grants `SELECT TO authenticated`. Insert/Update/Delete are locked to `service_role`. |
| Table `puzzles_private` | Server Only | **Zero** RLS policies for `authenticated` or `anon`. Accessible exclusively via `service_role`. |
| Table `game_attempts` | Player (Read-Only Own) | Players can only `SELECT` rows where `auth.uid() = user_id`. `INSERT` and `UPDATE` are restricted to `service_role`. Prevents self-grading, altering scores, or re-attempts. |

---

## 9. How to Run Tests

Run the comprehensive test suite with Node.js built-in test runner:

```powershell
# Run all tests (generator invariants + import validator suite)
npm test

# Run TypeScript type check
npm run typecheck
```

The test suite covers:
- Valid puzzle acceptance on synthetic and actual `cipher_puzzles.json` data.
- Token and punctuation handling, whole-token matching, and substring detection.
- Rejection of invalid message counts, missing/duplicate keywords, and extra/missing keyword occurrences.
- Rejection of mismatched word counts, invalid target counts, and bad answer strings.
- Rejection of reversed/unordered answer calculation and duplicate messages/IDs.
- Public/private pair consistency and absence of private data leakage in public objects.

---

## 10. How to Run the Application Locally

```powershell
# 1. Install dependencies
npm install

# 2. Validate and import pre-generated puzzles
npm run generate:import

# 3. (Optional) Run local SmolLM2 text generation
npm run generate:llm

# 4. (Optional) Run offline template generator
npm run generate
```
