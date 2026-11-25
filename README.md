# CIPHER//60 — Cipher Investigation Game

A 60-message reading puzzle wrapped in a small, server-authoritative web game.
Players register with a username and college ID, read one recovered conversation,
find two repeated keywords, turn the word counts of six messages into a six-digit
code, and race a 30-minute clock.

The repository contains two layers:

1. **The web application** — Next.js 15 App Router, TypeScript, Tailwind, Framer
   Motion, Supabase PostgreSQL. Passwordless access, signed HTTP-only sessions,
   server-held timers, private answer validation, results, and a leaderboard.
2. **The puzzle engine** — the original pre-generation, validation, public/private
   split, and Supabase import pipeline. It is unchanged and still runs on its own.

---

## 1. The Game

- **Access:** `User_Name` + `College_ID` only. There is no password and no email.
  The college ID must be exactly 10 digits and begin with `202`. Both fields are
  unique; the username is unique case-insensitively.
- **Archive:** 60 messages in fixed order, alternating between two participants.
  No message is marked as a target and no keyword is highlighted.
- **Clock:** the start and expiry are written by the server. Refreshing, changing
  pages, or submitting a wrong code never resets it. `GAME_DURATION_MINUTES`
  defaults to 30 and is configurable from 5 to 180.
- **Answer:** six digits, one word count per target message, in archive order.
  Wrong answers can be retried while time remains (rate limited, not locked out).
- **Completion:** the first correct submission atomically closes the session and
  records the server-measured duration. Only verified completions are ranked.
- **Result:** completion time, rank, archive ID, and the live leaderboard. Expired
  runs are closed without revealing the answer.

---

## 2. Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router, React 19, Route Handlers) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS + CSS variables, Geist Sans / Geist Mono |
| Motion | Framer Motion (respects `prefers-reduced-motion`) |
| Icons | Lucide |
| Database | Supabase PostgreSQL via `@supabase/supabase-js` |
| Sessions | HMAC-SHA256 signed token in an HTTP-only cookie |
| Tests | Node test runner through `tsx`, plus an end-to-end HTTP harness |

---

## 3. Local Setup

```powershell
npm install
Copy-Item .env.example .env
# Fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SESSION_SECRET
npm run dev
```

Open <http://localhost:3000>.

### Required environment variables

```dotenv
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...        # server only, never NEXT_PUBLIC_*
SESSION_SECRET=...                   # 32+ random characters
GAME_DURATION_MINUTES=30             # optional, 5–180
```

`DATABASE_URL` is only needed by Prisma/CLI migration tooling, not by the running
app. The app never ships a Supabase key to the browser: there is no
`NEXT_PUBLIC_*` Supabase credential in use and no client-side Supabase client.

> [!CAUTION]
> Keep `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, and `SESSION_SECRET` out of
> commits, screenshots, logs, and client bundles. `.env`, `.env.local`, the
> private puzzle file, and build output are gitignored.

---

## 4. Database

Two migrations live in `supabase/migrations/`:

| File | Purpose |
|---|---|
| `001_create_puzzle_tables.sql` | `puzzles_public`, `puzzles_private`, `game_attempts`, RLS policies |
| `002_profiles_and_game_sessions.sql` | `profiles`, `answer_attempts`, timer/result columns, indexes, integrity |

Migration 002 is **additive**. It keeps every existing puzzle row, keeps the
existing `game_attempts` table, adds `expires_at`, `completed_at`, and
`duration_ms`, and expands the status check to include `expired`. It also:

- creates `profiles` with a generated `username_key` (`lower(username)`), a unique
  index on that key, a unique index on `college_id`, and format checks;
- creates `answer_attempts` as a server-only audit trail;
- adds a unique index on `game_attempts(user_id)` — one authoritative session per
  player;
- adds a partial index for the leaderboard;
- adds `NOT VALID` foreign keys so new rows are checked without rejecting any
  legacy rows;
- enables RLS on both new tables with **no player policies** (deny by default;
  only the service role reads or writes them).

### Applying migrations

**Supabase Dashboard (recommended if direct Postgres is blocked)**

1. Open **SQL Editor → New query**.
2. Paste `supabase/migrations/002_profiles_and_game_sessions.sql` and click **Run**.
3. Verify with `select count(*) from public.profiles;` and
   `select column_name from information_schema.columns where table_name = 'game_attempts';`

**CLI / Prisma**

```powershell
npx prisma db execute --file supabase/migrations/002_profiles_and_game_sessions.sql
```

If the direct database host is IPv6-only on your network, use the **Session
pooler** connection string from **Project Settings → Database** (host
`aws-0-<region>.pooler.supabase.com`, user `postgres.<project-ref>`) or run the
SQL in the dashboard. `P1000`/`P1001` from Prisma almost always means the
connection string was not reachable, not that the SQL is wrong.

### Tables used by the app

| Table | Access | Notes |
|---|---|---|
| `puzzles_public` | server only in this app | messages are returned without secrets |
| `puzzles_private` | server only | `correct_answer`, keywords, target metadata |
| `profiles` | server only | username, college ID, timestamps |
| `game_attempts` | server only | one row per player: timer, status, duration |
| `answer_attempts` | server only | every submitted code, correct or not |

---

## 5. Security Model

- **Server-owned timer.** `started_at` and `expires_at` are written at session
  creation. The browser only renders a countdown derived from `serverNow`; it
  never sends an expiry.
- **Atomic completion.** The correct update is conditional on the session still
  being active and not already completed. Concurrent correct submissions cannot
  create two completions.
- **Answer secrecy.** The client receives only `{ id, text }` messages. The
  correct answer is compared on the server with a constant-time comparison and
  is never included in a response, including wrong-answer responses and results.
- **Session integrity.** The cookie contains `uid.issuedAt.expiresAt` signed with
  HMAC-SHA256 using `SESSION_SECRET`. Verification is constant-time and fails
  closed on malformed, tampered, or expired tokens. The cookie is `HttpOnly`,
  `SameSite=Lax`, `Path=/`, and `Secure` in production.
- **Authorization.** All database reads/writes happen in server components or
  route handlers through the service-role client. Protected pages call
  `requireProfile()`; APIs return `401` without a valid session.
- **CSRF.** State-changing requests are same-origin checked, and session cookies
  are `SameSite=Lax`.
- **Abuse limits.** Wrong answers are capped per 10-second window; the clock still
  runs. The limiter is intentionally simple and database-backed.
- **RLS.** Every table keeps RLS enabled. New tables have no policies at all, so
  even a leaked anon/publishable key cannot read profiles, attempts, or answers.
- **Leaderboard privacy.** Standings expose username, duration, and completion
  time only. College IDs and answers are never rendered.

---

## 6. Routes

| Route | Description |
|---|---|
| `/` | Register / log in (passwordless) |
| `/rules` | Briefing, counting example, and game entry/resume |
| `/game` | 60-message archive + timer/attempt rail or sticky mobile bar |
| `/game/answer` | Six-digit verification terminal |
| `/result` | Completion or expiry summary and leaderboard preview |
| `/leaderboard` | Full standings, solver count, fastest time, own rank |
| `POST /api/auth/register` | Creates a profile and session |
| `POST /api/auth/login` | Looks up a profile by college ID |
| `POST /api/auth/logout` | Clears the session cookie |
| `POST /api/game/start` | Creates or resumes the single session |
| `GET /api/game/state` | Server time, expiry, status, attempts |
| `POST /api/game/submit` | Validates a six-digit code |

All API responses set `Cache-Control: no-store`.

---

## 7. Design

- Grounded dark palette: canvas `#09090B`, surface `#111114`, elevated `#18181B`,
  borders `#27272A`, ink `#F4F4F5`, accent blue `#3B82F6`, signal `#10B981`,
  warn `#F59E0B`, danger `#EF4444`.
- Faint grain, dot field, and a single restrained radial wash. No neon, no
  cyberpunk grid, no glassmorphism.
- Desktop (`≥1280px`) shows a persistent sidebar plus a 340px game rail.
  Tablet collapses the rail into a sticky control bar. Mobile keeps the
  conversation full-width with a compact app bar and slide-over navigation.
- The archive renders left/right bubbles with message number, sender, and archive
  timestamp. Target messages and keywords are never visually distinguished.
- Motion is short and functional, and is disabled under reduced-motion.

---

## 8. Tests and Verification

```powershell
npm test           # unit tests (Node test runner via tsx)
npm run typecheck  # tsc --noEmit
npm run build      # production build
```

Unit suites cover:

- college ID/username/answer validation, including over-long ID rejection;
- signed session tokens: valid, expired, tampered payload, tampered signature,
  wrong secret, malformed input, short secret;
- archive construction: 60 messages, order, alternation, determinism, no secret
  fields, chronological clocks;
- leaderboard ranking: fastest-first, shared ranks, tie ordering, no mutation;
- formatting, plus the original engine and import-validator suites.

### End-to-end harness

`tests/support/e2e-app.mjs` starts the production build against a local
PostgREST-compatible stand-in seeded from the real puzzle files, then drives the
real HTTP routes:

```powershell
npm run build
node tests/support/e2e-app.mjs
```

It verifies registration and duplicate handling, cookie flags, redirects,
60-message rendering, absence of answer data, wrong-answer retries, rate limiting,
atomic concurrent starts, correct completion, redirects after completion/expiry,
result and leaderboard contents, logout, 404s, and cache headers. It does not
touch the production database.

`tests/support/mock-postgrest.mjs` is a test-only file and is never imported by
application code.

---

## 9. Puzzle Engine

The sections below describe the original pre-generation pipeline. They remain
accurate and independent of the web app.

### 9.1 Architecture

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

**Core principles**

- **No LLM dependency in production:** puzzles are pre-generated, so gameplay has
  no model download or inference delay and no non-deterministic text.
- **Server-authoritative validation:** the answer, target positions, and keywords
  live in `puzzles_private` and are read only by server code.
- **Strict data segregation:** public files and tables contain only message IDs
  and text.
- **Generator preserved:** `npm run generate:llm` (SmolLM2) and
  `npm run generate` (templates) remain available for new puzzle sets.

### 9.2 Adding or replacing source puzzles

1. Place the puzzle JSON at `cipher_puzzles.json` (or pass `--input=<path>`).
2. Use this schema:

```json
{
  "puzzles": [
    {
      "id": "P001",
      "keywords": { "keyword1": "LAPTOP", "keyword2": "CHARGER" },
      "messages": [
        {
          "id": 4,
          "text": "My LAPTOP died during the lecture.",
          "target": true,
          "keyword": "LAPTOP",
          "word_count": 6
        }
      ],
      "answer": "686777",
      "validation": { "valid": true }
    }
  ]
}
```

3. Run `npm run generate:import`.

### 9.3 Validation rules

`src/cipher/import-validator.ts` independently verifies 18 rules, ignoring the
generator's own `validation.valid` flag:

1. Exactly 60 messages.
2. Exactly 2 non-empty, distinct keywords.
3. Exactly 3 occurrences of `keyword1`.
4. Exactly 3 occurrences of `keyword2`.
5. Exactly 6 target messages.
6. Exactly 3 targets for `keyword1`.
7. Exactly 3 targets for `keyword2`.
8. Each target contains its assigned keyword exactly once.
9. No non-target contains either keyword.
10. Every target has 1–9 words.
11. Stored `word_count` matches the actual count.
12. The answer matches target word counts in message-id order.
13. The answer is exactly six numeric digits, kept as a string.
14. No duplicate message IDs.
15. No duplicate message texts.
16. All message texts are non-empty after trimming.
17. Puzzle IDs are unique and non-empty.
18. No accidental embedded occurrences (for example `STAGE` inside `backstage`).

Matching splits on whitespace, strips leading/trailing punctuation, compares
case-insensitively, and separately flags keywords embedded inside larger tokens.

### 9.4 Generating public/private files

```powershell
npm run generate:import
```

Outputs:

- `puzzle-validation-report.json` — aggregate audit and per-puzzle errors;
- `puzzles_public.json` — `{ id, messages: [{ id, text }] }` only;
- `puzzles_private.json` — keywords, string answer, and sorted targets (gitignored).

Use `--strict` to abort without writing outputs if any puzzle fails validation.

### 9.5 Importing into Supabase

After applying migration 001:

```powershell
npm run import:supabase
```

The importer verifies credentials, checks 1:1 public/private ID matching, and
upserts in batches of 50 (public first, then private) so it can be re-run safely.

### 9.6 Original data-protection table

| Asset | Access level | Protection |
|---|---|---|
| `puzzles_public.json` | Public | Only `{ id, messages: [{ id, text }] }` |
| `puzzles_private.json` | Server only | Gitignored; never bundled |
| `puzzles_public` | App server | RLS + service-role access |
| `puzzles_private` | Server only | RLS with no player policy |
| `profiles` / `answer_attempts` | Server only | RLS enabled, zero policies |
| `game_attempts` | App server | RLS; reads/writes through route handlers |

---

## 10. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `SESSION_SECRET is missing or too short` | Add a 32+ character secret to `.env` and restart. |
| Game routes redirect to `/` immediately | The cookie is missing/expired, or `SESSION_SECRET` changed after signing. Log in again. |
| `P1000` / `P1001` from Prisma | Direct Postgres host unreachable or wrong password. Run the migration in the Supabase SQL Editor, or use the session pooler connection string. |
| `Could not find the table 'public.profiles'` | Migration 002 has not been applied. |
| Registration returns 500 | Check `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` and server logs. |
| Countdown appears frozen | The tab was suspended; the timer re-syncs with `/api/game/state` every 30 seconds. Submissions always use server time. |
