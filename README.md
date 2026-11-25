<div align="center">

<img src="./assets/hero-banner.svg" alt="CIPHER//60 Hero Banner" width="100%" />

<br /><br />

<p align="center">
  <img src="https://img.shields.io/badge/Archive-60_Messages-18181B?style=flat-square&labelColor=111114&color=3B82F6" alt="60 Messages" />
  <img src="https://img.shields.io/badge/Cipher-6--Digit_OTP-18181B?style=flat-square&labelColor=111114&color=10B981" alt="6-Digit OTP" />
  <img src="https://img.shields.io/badge/Validation-18--Rule_Audit-18181B?style=flat-square&labelColor=111114&color=27272A" alt="18-Rule Validation" />
  <img src="https://img.shields.io/badge/Tests-149_Unit_%7C_33_E2E-18181B?style=flat-square&labelColor=111114&color=27272A" alt="Tests Passing" />
</p>

</div>

---

## System Highlights

<div align="center">
  <img src="./assets/highlights.svg" alt="CIPHER//60 System Highlights" width="100%" />
</div>

<br />

| Category | Specification | Behavior |
| :--- | :--- | :--- |
| **Access Model** | Passwordless `User_Name` + `College_ID` (`202XXXXXXX`) | HMAC-SHA256 signed HTTP-only cookie (`SameSite=Lax`, `Secure`) |
| **Session Engine** | Multi-game per account (`game_attempts`) | One active session at a time; never assigns a previously played puzzle twice |
| **Clock Authority** | Server-recorded `started_at` & `expires_at` | Continues across refreshes, page switches, logouts, and wrong submissions |
| **Submission Policy** | Unlimited retries while active | 10-per-10s anti-abuse throttle; atomic completion via PostgreSQL RPC |
| **Leaderboard** | Fastest verified completion per player | Slower runs never overwrite a personal best; ties break by earliest timestamp |
| **Data Protection** | Zero browser DB keys + Strict RLS | Answers, target IDs, and word counts never leave the server |

---

## Game Rules & How to Play

> [!IMPORTANT]
> **Objective:** Read your assigned **60-message conversation archive**, locate all **6 messages** containing your **2 target keywords** (3 occurrences each), count the words in each of those 6 messages, and combine those counts in chronological order to produce a **6-digit code**.

### Player Flow

```mermaid
flowchart LR
    A["1. Access<br/>User_Name + College_ID"] --> B["2. Briefing Hub<br/>Start or Resume Session"]
    B --> C["3. Chat Archive<br/>60 Messages + 2 Keywords"]
    C --> D["4. OTP Terminal<br/>Submit 6-Digit Code"]
    D -->|"Incorrect (Clock Runs)"| C
    D -->|"Verified Correct"| E["5. Best-Time Standings<br/>Play Next Unplayed Puzzle"]
```

### Step-by-Step Solving Guide

1. **Read Your Two Target Keywords:** Both keywords are shown in the side panel on desktop (or compact bar on mobile). They are **never highlighted** inside the conversation.
2. **Inspect Messages `#01` to `#60`:** Every archive is displayed as a clean, chronological left-and-right dialogue between two participants.
3. **Identify All 6 Matching Messages:**
   - **Keyword 1** appears in **exactly 3 messages**.
   - **Keyword 2** appears in **exactly 3 messages**.
   - No message contains both keywords, and non-target messages never hide accidental embedded matches.
4. **Count Words Per Target Message:** Every target message contains between **1 and 9 words**, yielding a single numeric digit (`1–9`).
5. **Keep Chronological Order:** Line up the 6 word counts from the lowest message number to the highest message number.
6. **Enter the 6-Digit Code:** Click **Ready →** (or press `Enter`) to open the verification terminal and submit before the timer reaches `00:00`.

### Worked Example

Suppose your assigned keywords are **`PUZZLE`** and **`ELEVATOR`**:

| Order | Message # | Intercepted Message | Matched Keyword | Word Count (Digit) |
| :---: | :---: | :--- | :---: | :---: |
| 1st | `#06` | *"Found the missing **PUZZLE** piece, finally!"* | `PUZZLE` | **6** |
| 2nd | `#14` | *"Take the **ELEVATOR** up now."* | `ELEVATOR` | **5** |
| 3rd | `#23` | *"Is the **PUZZLE** box still inside the locker?"* | `PUZZLE` | **8** |
| 4th | `#37` | *"The **ELEVATOR** stalled between floors three and four."* | `ELEVATOR` | **8** |
| 5th | `#49` | *"Bring that **PUZZLE** upstairs tonight."* | `PUZZLE` | **5** |
| 6th | `#58` | *"Meet near the north **ELEVATOR** doors."* | `ELEVATOR` | **6** |

> **Final 6-Digit Cipher:** `658856` *(strictly following message order `#06 → #14 → #23 → #37 → #49 → #58`)*.

### Official Match Rules

- **Unique Account Identity:** Register once with a unique `User_Name` and a 10-digit `College_ID` beginning with `202`. Returning players sign straight back in with their `College_ID`.
- **Multiple Unique Runs:** Players can complete multiple different puzzles on the same account and stop whenever they choose. A player is never assigned the same puzzle twice.
- **One Active Run at a Time:** Only one `in_progress` session may run at any moment. Logging out during an active game preserves the session and original start time so you can resume if time remains.
- **Unstoppable Server Clock:** Each session runs for **30 minutes** (configurable `5–180` minutes). Refreshing, changing screens, or submitting wrong answers never pauses or resets the clock.
- **Unlimited Retries:** Wrong codes do not end your run. Return to the archive and retry until you solve it or the clock expires *(protected by a 10-per-10s burst rate limit)*.
- **Hard Expiry:** Once the countdown reaches `00:00`, submissions close immediately and the session is marked `expired` without revealing the answer. You can immediately start a fresh unplayed puzzle.
- **Best-Time Leaderboard:** Standings rank players strictly by their **fastest verified completion time** across all runs. Slower runs never replace an existing personal best; ties break by earliest completion timestamp. `College_ID` is never displayed publicly.

---

## Architecture

The codebase is organized into two independent layers:

1. **Web Application** — App Router UI, passwordless HMAC-SHA256 session auth, server-authoritative game routes, multi-session assignment, and best-time standings.
2. **Puzzle Engine** — Offline pre-generation, 18-rule validation, public/private record splitting, and idempotent batch Supabase importer (`src/cipher/`).

```mermaid
flowchart TB
    subgraph Client ["Browser — Next.js App Router"]
        UI["Auth • Rules Hub • 60-Msg Chat Archive • 6-Digit OTP Terminal • Leaderboard"]
    end

    subgraph Server ["Vercel Serverless — Route Handlers & RSC"]
        Auth["HMAC-SHA256 Cookie Auth + Same-Origin CSRF Guard"]
        API["/api/auth/*  •  /api/game/start  •  state  •  submit"]
    end

    subgraph DB ["Supabase PostgreSQL — Strict RLS Enabled"]
        RPC["Atomic PL/pgSQL RPCs<br/>start_game_session • complete_game_session<br/>get_player_progress • get_player_best_times"]
        Pub[("puzzles_public<br/>(60 plain messages)")]
        Priv[("puzzles_private<br/>(answers & targets)")]
        Sess[("profiles • game_attempts<br/>answer_attempts")]
    end

    UI <-->|"HTTP-Only Cookie + JSON<br/>(Zero DB keys in browser)"| Auth
    Auth --> API
    API -->|"Service Role Only"| RPC
    RPC --> Pub
    RPC --> Priv
    RPC --> Sess
```

---

## Security & Anti-Cheat Design

- **Zero Client Database Credentials:** No `NEXT_PUBLIC_*` Supabase keys exist in the app. Every query executes exclusively inside server components and Route Handlers via the service role.
- **Strict Row Level Security (RLS):** Enabled across every table. `puzzles_private`, `profiles`, `game_attempts`, and `answer_attempts` deny all `anon` and `authenticated` browser access by default.
- **Race-Condition Safe RPCs:** `start_game_session` acquires a per-user `pg_advisory_xact_lock` to prevent concurrent duplicate assignments or double active sessions. `complete_game_session` locks the session row with `FOR UPDATE` so completions are strictly atomic and idempotent.
- **Constant-Time Verification:** Both HMAC session signatures and 6-digit answer checks use constant-time comparison. Correct answers are never returned in any API payload.

---

## Setup & Deployment

### 1. Clone & Install

```bash
git clone <your-repository-url>
cd cipher-60
npm install
```

### 2. Run Database Migrations in Supabase

Open your **Supabase Dashboard → SQL Editor → New query** and execute the three additive migrations in order:

1. `supabase/migrations/001_create_puzzle_tables.sql` — Creates `puzzles_public`, `puzzles_private`, `game_attempts`, and base RLS.
2. `supabase/migrations/002_profiles_and_game_sessions.sql` — Adds `profiles` (case-insensitive unique username + `202XXXXXXX` check), `answer_attempts`, and server timer columns.
3. `supabase/migrations/003_multi_session_best_times.sql` — Enables multi-game sessions per player (`game_attempts_one_active_per_user`), adds `abandoned` status, and installs the four atomic RPCs.

### 3. Validate & Import Puzzles

Configure your server credentials in `.env`, then run the 18-rule validator and Supabase batch importer:

```bash
npm run generate:import   # Audits all 18 rules & splits public/private JSON
npm run import:supabase   # Batch-upserts verified puzzles into Supabase
```

### 4. Configure Environment Variables

Add these variables in **Vercel → Project Settings → Environment Variables**:

```dotenv
SUPABASE_URL=[https://your-project.supabase.co](https://your-project.supabase.co)
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
SESSION_SECRET=a-cryptographically-random-string-of-32-plus-characters
GAME_DURATION_MINUTES=30
```

> [!CAUTION]
> Never prefix `SUPABASE_SERVICE_ROLE_KEY` or `SESSION_SECRET` with `NEXT_PUBLIC_`, and never commit `.env` or `puzzles_private.json`.

### 5. Deploy on Vercel

1. Push your repository to GitHub.
2. In **Vercel**, select **Add New → Project** and import the repository (skip Vercel's built-in Supabase integration since your database is already provisioned).
3. Add the environment variables from Step 4 and click **Deploy**.
4. *(Recommended)* Under **Vercel → Settings → Functions → Function Regions**, match your Serverless Function region to your Supabase project's database region, save, and **Redeploy**.

---

## Verification Suite

```bash
npm run typecheck               # Strict TypeScript check
npm test                        # 149 unit tests (validation, HMAC tokens, ranking, engine)
npm run build                   # Production build verification
node tests/support/e2e-app.mjs  # 33 end-to-end HTTP tests against a local PostgREST mock
```

---

<details>
<summary><strong>Reference: Routes & API Endpoints</strong></summary>

<br />

| Route | Purpose |
| :--- | :--- |
| `/` | Passwordless registration & returning login (`User_Name` + `College_ID`) |
| `/rules` | Mission briefing, progress summary, and **Start New Game / Resume** hub |
| `/game` | 60-message left/right archive, server-synced countdown, and target keywords |
| `/game/answer` | 6-digit OTP verification terminal |
| `/result` | Run result, personal best, rank, and **Play Another Puzzle** action |
| `/leaderboard` | Global best-time leaderboard across all verified solvers |
| `POST /api/auth/register` | Validates inputs, creates player profile, and issues signed session cookie |
| `POST /api/auth/login` | Resumes existing account by `College_ID` |
| `POST /api/auth/logout` | Clears session cookie while preserving active session and history |
| `POST /api/game/start` | Atomically resumes active session or assigns next unplayed puzzle |
| `GET /api/game/state` | Returns server time, expiry, attempt count, and target keywords (`no-store`) |
| `POST /api/game/submit` | Constant-time 6-digit validation and atomic session completion |

</details>

<details>
<summary><strong>Reference: 18-Rule Puzzle Validator</strong></summary>

<br />

`src/cipher/import-validator.ts` independently audits every puzzle before splitting public and private records:

1. Exactly **60 messages** with unique, non-empty IDs and unique, non-empty texts.
2. Exactly **2 distinct, non-empty keywords** (`keyword1`, `keyword2`).
3. Exactly **3 occurrences** of `keyword1` and **3 occurrences** of `keyword2` (**6 target messages total**).
4. Each target message contains its assigned keyword **once**; non-target messages contain **neither** keyword.
5. Zero embedded substring leaks (e.g., `STAGE` inside `backstage`).
6. Every target message contains **1–9 words**, matching its stored `word_count`.
7. Final answer is a **6-digit string** matching target word counts in ascending message-ID order.

</details>

<details>
<summary><strong>Troubleshooting</strong></summary>

<br />

| Symptom | Resolution |
| :--- | :--- |
| `SESSION_SECRET is missing or too short` | Set `SESSION_SECRET` to 32+ random characters in Vercel Environment Variables and redeploy. |
| Redirected to `/` immediately | Session cookie expired or `SESSION_SECRET` was rotated. Sign back in with `College_ID`. |
| Missing table or RPC errors | Verify migrations `001`, `002`, and `003` have all been executed in the Supabase SQL Editor. |
| High API latency in production | Match Vercel's **Function Region** to your Supabase project's region and redeploy. |

</details>