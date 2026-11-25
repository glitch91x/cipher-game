<div align="center">

<!-- Animated Waving Obsidian-Emerald Header Banner -->
<a href="https://your-app.vercel.app">
  <img width="100%" src="https://capsule-render.vercel.app/api?type=waving&color=0:09090B,55:111827,100:064E3B&height=220&section=header&text=CIPHER%20%2F%2F%2060&fontSize=62&fontColor=F4F4F5&fontAlignY=38&animation=twinkling&desc=Dark-Mode%20Cyber-Investigation%20Cipher%20Game&descAlignY=62&descSize=16&descColor=A1A1AA" alt="CIPHER//60 Animated Banner" />
</a>

<!-- Animated Terminal Status Ticker -->
<a href="https://your-app.vercel.app">
  <img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=17&duration=2600&pause=1100&color=10B981&center=true&vCenter=true&width=740&height=44&lines=%3E+LIVE+ON+VERCEL+%E2%80%A2+SERVER-AUTHORITATIVE+GAMEPLAY;%3E+60+INTERCEPTED+MESSAGES+%E2%80%A2+2+TARGET+KEYWORDS+%E2%80%A2+1+CODE;%3E+97+UNIQUE+PUZZLES+PER+ACCOUNT+%E2%80%A2+BEST-TIME+LEADERBOARD" alt="CIPHER//60 Terminal Ticker" />
</a>

<br />

<!-- Primary Action & Status Badges -->
<p align="center">
  <a href="https://your-app.vercel.app">
    <img src="https://img.shields.io/badge/PLAY_LIVE-DEPLOYED_ON_VERCEL-10B981?style=for-the-badge&logo=vercel&logoColor=09090B" alt="Play Live on Vercel" />
  </a>
  <img src="https://img.shields.io/badge/PUZZLE_POOL-97_VERIFIED-18181B?style=for-the-badge&logo=databricks&logoColor=3B82F6" alt="97 Verified Puzzles" />
  <img src="https://img.shields.io/badge/CLOCK-30_MIN_SERVER_SYNC-18181B?style=for-the-badge&logo=clockify&logoColor=F59E0B" alt="Server-Synced Clock" />
  <img src="https://img.shields.io/badge/TESTS-149_UNIT_%7C_33_E2E-18181B?style=for-the-badge&logo=checkmarx&logoColor=10B981" alt="All Tests Passing" />
</p>

<!-- Animated Tech Stack Icons -->
<p align="center">
  <img src="https://skillicons.dev/icons?i=nextjs,react,ts,tailwind,supabase,postgres,vercel&theme=dark" alt="Tech Stack Icons" />
</p>

<br />

<img width="100%" src="https://capsule-render.vercel.app/api?type=rect&color=0:09090B,50:10B981,100:09090B&height=2" alt="Divider" />

</div>

## What is CIPHER//60?

**CIPHER//60** is a full-stack, multiplayer-ready cyber-investigation game deployed on **Vercel** and backed by **Supabase PostgreSQL**.

Players authenticate without passwords using a unique username and 10-digit College ID, open a recovered 60-message conversation archive, track down **two target keywords**, convert the six matching messages into a **6-digit verification code**, and race a **30-minute server-authoritative clock** to climb the global best-time leaderboard.

The repository is cleanly divided into two independent layers:

1. **The Web Application** — Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Framer Motion, passwordless HMAC-signed HTTP-only sessions, multi-game tracking, and atomic PostgreSQL RPCs.
2. **The Puzzle Engine** — An offline TypeScript pre-generation, 18-rule validation, public/private splitting, and batch Supabase import pipeline.

---

## Game Rules & How to Play

> [!IMPORTANT]
> **Core Objective:** Read your assigned 60-message conversation archive, locate the **6 messages** containing your **2 target keywords** (each keyword appears **exactly 3 times**), count the words in each of those 6 messages, and combine the counts in chronological order to form a **6-digit code**.

### The Player Journey

```mermaid
flowchart LR
    A["1. Sign In<br/>User_Name + College_ID"] --> B["2. Briefing Hub<br/>Start or Resume Run"]
    B --> C["3. Read Archive<br/>60 Messages + 2 Keywords"]
    C --> D["4. Verification Terminal<br/>Enter 6-Digit OTP"]
    D -->|"Incorrect (Timer Keeps Running)"| C
    D -->|"Verified Correct"| E["5. Best-Time Leaderboard<br/>Play Next Unplayed Puzzle"]
```

### Step-by-Step Solving Guide

1. **Check Your Two Target Keywords:** Displayed in the right-hand control panel (or compact top bar on mobile). They are **never highlighted** inside the chat.
2. **Scan All 60 Messages Chronologically:** Read from message `#01` through `#60`. Every puzzle is rendered as a clean left-and-right dialogue between two participants.
3. **Locate All 6 Matching Messages:**
   - Keyword 1 appears in **exactly 3 messages**.
   - Keyword 2 appears in **exactly 3 messages**.
   - No target message contains both keywords, and no non-target message hides an accidental embedded match.
4. **Count the Words in Each Target Message:** Every target message has between **1 and 9 words**, producing a single digit (`1–9`).
5. **Preserve Original Message Order:** Line up the 6 word counts from lowest message number to highest message number.
6. **Submit at the Verification Terminal:** Click **Ready →** (or press `Enter`), enter your 6-digit code in the OTP terminal, and submit before the clock hits `00:00`.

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

> **Resulting 6-Digit Cipher:** `658856` *(arranged strictly in message order `#06 → #14 → #23 → #37 → #49 → #58`)*.

### Official Match Rules

| Rule | Details |
| :--- | :--- |
| **Access Credentials** | Passwordless entry using a unique `User_Name` and a 10-digit `College_ID` starting with `202` (e.g., `2021234567`). |
| **Up to 97 Unique Puzzles** | One account can play up to **97 different puzzles**. You will never be assigned the same puzzle twice. Stop whenever you like or keep pushing for a faster time. |
| **One Active Run at a Time** | You can hold multiple completed/expired runs in your history, but only **one active (`in_progress`) session** at any moment. |
| **Unstoppable Server Clock** | Each run lasts **30 minutes** (configurable `5–180` min). The start and expiry timestamps live on the server—refreshing, navigating pages, or logging out never pauses or resets the timer. |
| **Session Persistence** | Logging out during an active game preserves your session and original start time. Log back in to resume right where you left off. |
| **Unlimited Retries** | Submitting a wrong code does **not** end your game or reset your clock. Return to the archive and retry while time remains *(a light 10-per-10s burst throttle prevents automated spam)*. |
| **Hard Expiry** | If the countdown reaches `00:00`, submissions lock immediately and the run is marked `expired` without revealing the answer. You can immediately start a new unplayed puzzle. |
| **Best-Time Leaderboard** | Every player is ranked by their **fastest verified completion time** across all runs. Slower runs never overwrite your personal best. Ties break strictly by earliest completion timestamp. Only `username`, best time, and completion date are shown—`College_ID` is never exposed. |

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client ["Browser — Next.js App Router"]
        UI["Auth • Rules Hub • 60-Msg Chat Archive • 6-Digit OTP Terminal • Leaderboard"]
    end

    subgraph Server ["Vercel Serverless — Next.js Route Handlers & RSC"]
        Auth["HMAC-SHA256 Signed HTTP-Only Cookie<br/>+ Same-Origin CSRF Guard"]
        API["/api/auth/* & /api/game/start • state • submit"]
    end

    subgraph DB ["Supabase PostgreSQL — Strict RLS Enabled"]
        RPC["Atomic PL/pgSQL RPCs<br/>• start_game_session (pg_advisory_xact_lock)<br/>• complete_game_session (FOR UPDATE)<br/>• get_player_progress<br/>• get_player_best_times"]
        Pub[("puzzles_public<br/>60 messages only")]
        Priv[("puzzles_private<br/>answers & target metadata")]
        Data[("profiles • game_attempts<br/>answer_attempts")]
    end

    UI <-->|"HTTP-Only Cookie + Safe JSON<br/>(Zero Supabase keys in browser)"| Auth
    Auth --> API
    API -->|"Service Role Only"| RPC
    RPC --> Pub
    RPC --> Priv
    RPC --> Data
```

---

## Visual Direction & Colour Grading

CIPHER//60 uses an intentional, human-crafted dark palette modeled after modern engineering workspaces and encrypted messaging clients—zero neon clutter, zero fake sci-fi noise:

| Token | Swatch | Role |
| :--- | :---: | :--- |
| **Obsidian Canvas** | ![#09090B](https://img.shields.io/badge/-%2309090B-09090B?style=flat-square) | Primary page background with subtle top-down tonal depth |
| **Panel Surface** | ![#111114](https://img.shields.io/badge/-%23111114-111114?style=flat-square) | Sidebar navigation, right control rail, and table surfaces |
| **Elevated Card** | ![#18181B](https://img.shields.io/badge/-%2318181B-18181B?style=flat-square) | Left/right chat bubbles, OTP input cells, and rule cards |
| **Hairline Border** | ![#27272A](https://img.shields.io/badge/-%2327272A-27272A?style=flat-square) | Crisp 1px structural framing (`#3F3F46` on hover) |
| **Primary Ink** | ![#F4F4F5](https://img.shields.io/badge/-%23F4F4F5-F4F4F5?style=flat-square) | High-contrast text and primary action buttons |
| **Accent Blue** | ![#3B82F6](https://img.shields.io/badge/-%233B82F6-3B82F6?style=flat-square) | Active navigation indicators and keyboard focus rings |
| **Signal Emerald** | ![#10B981](https://img.shields.io/badge/-%2310B981-10B981?style=flat-square) | Active session status and verified completions |
| **Warning / Critical** | ![#F59E0B](https://img.shields.io/badge/-%23F59E0B-F59E0B?style=flat-square) ![#EF4444](https://img.shields.io/badge/-%23EF4444-EF4444?style=flat-square) | Low-time alerts, invalid submissions, and expired state |

---

## Security & Anti-Cheat Architecture

> [!TIP]
> **Zero Browser Credentials:** There are **no** `NEXT_PUBLIC_*` Supabase keys in this project. Every database read and write happens strictly on the server via the service role.

- **Row Level Security (RLS):** Enabled on every table. `puzzles_private`, `profiles`, `game_attempts`, and `answer_attempts` deny all public/anon access by default.
- **Race-Condition Proof RPCs:** `start_game_session` acquires a per-user `pg_advisory_xact_lock` so concurrent requests can never create two active runs or assign a duplicate puzzle. `complete_game_session` uses row-level `FOR UPDATE` locking for atomic, idempotent completion.
- **Zero Answer Leakage:** The client receives only the 60 plain `{ id, text }` messages and the two target keyword strings. Correct answers, target message IDs, and word counts never leave PostgreSQL/server handlers—even after a game expires.
- **Constant-Time Checks:** Both HMAC-SHA256 session cookie verification and 6-digit answer checks use constant-time comparison to prevent timing leaks.

---

## How to Set Up & Deploy

### 1. Clone & Install Dependencies

```bash
git clone <your-repository-url>
cd cipher-60
npm install
```

### 2. Provision the Supabase Database

Open your **Supabase Dashboard → SQL Editor → New query** and run the three additive migrations in order:

1. `supabase/migrations/001_create_puzzle_tables.sql` — Creates `puzzles_public`, `puzzles_private`, `game_attempts`, and base RLS.
2. `supabase/migrations/002_profiles_and_game_sessions.sql` — Adds `profiles` (case-insensitive unique username + `202XXXXXXX` check), `answer_attempts`, and timer columns.
3. `supabase/migrations/003_multi_session_best_times.sql` — Enables multi-game sessions per player, adds `abandoned` status, and installs the four atomic RPCs.

### 3. Validate & Import the 97-Puzzle Dataset

Create a `.env` file with your server credentials, then validate and batch-upsert the puzzle pool into Supabase:

```bash
npm run generate:import   # Validates all 18 rules & splits public/private JSON
npm run import:supabase   # Batch-upserts verified puzzles into Supabase
```

### 4. Configure Environment Variables

Add these environment variables in your hosting provider (**Vercel → Project Settings → Environment Variables**):

```dotenv
SUPABASE_URL=[https://your-project.supabase.co](https://your-project.supabase.co)
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
SESSION_SECRET=a-cryptographically-random-string-of-32-plus-characters
GAME_DURATION_MINUTES=30
```

> [!CAUTION]
> Never prefix `SUPABASE_SERVICE_ROLE_KEY` or `SESSION_SECRET` with `NEXT_PUBLIC_`, and never commit `.env` or `puzzles_private.json` to version control.

### 5. Deploy on Vercel

1. Push your repository to GitHub.
2. In **Vercel**, click **Add New → Project** and import your repository (skip Vercel's built-in Supabase integration since your project is already provisioned).
3. Paste the environment variables from Step 4 and click **Deploy**.
4. *(Recommended for lowest latency)* Go to **Vercel → Settings → Functions → Function Regions**, choose the region closest to your Supabase database, save, and **Redeploy**.

---

## Verification & Testing Suite

Run the full verification suite before pushing production releases:

```bash
npm run typecheck               # Strict TypeScript validation
npm test                        # 149 unit tests (validation, HMAC tokens, ranking, engine)
npm run build                   # Production Next.js build check
node tests/support/e2e-app.mjs  # 33 end-to-end HTTP tests (isolated mock PostgREST)
```

---

<details>
<summary><strong>Reference: Application Routes & API Endpoints</strong></summary>

<br />

| Route | Purpose |
| :--- | :--- |
| `/` | Passwordless registration & returning login (`User_Name` + `College_ID`) |
| `/rules` | Mission briefing, progress tracker (`played / 97`), and **Start New Game / Resume** hub |
| `/game` | 60-message left/right chat archive, live server countdown, and target keywords |
| `/game/answer` | 6-digit OTP verification terminal |
| `/result` | Run summary, personal best time, rank, and **Play Another Puzzle** action |
| `/leaderboard` | Global best-time leaderboard across all verified solvers |
| `POST /api/auth/register` | Validates inputs, creates player profile, and sets signed HTTP-only cookie |
| `POST /api/auth/login` | Resumes an existing account by `College_ID` |
| `POST /api/auth/logout` | Clears session cookie while preserving active sessions and history |
| `POST /api/game/start` | Atomically resumes active session or assigns a fresh unplayed puzzle (`409` if all 97 played) |
| `GET /api/game/state` | Returns server timestamp, expiry, attempt count, and target keywords (`Cache-Control: no-store`) |
| `POST /api/game/submit` | Constant-time 6-digit validation and atomic session completion |

</details>

<details>
<summary><strong>Reference: 18-Rule Puzzle Validator & Pipeline</strong></summary>

<br />

`src/cipher/import-validator.ts` independently audits every puzzle before splitting public and private records (ignoring any generator self-validation flag):

1. Exactly **60 messages** with unique, non-empty IDs and unique, non-empty texts.
2. Exactly **2 distinct, non-empty keywords** (`keyword1`, `keyword2`).
3. Exactly **3 occurrences** of `keyword1` and **3 occurrences** of `keyword2` (**6 total target messages**).
4. Each target message contains its assigned keyword **once**; non-target messages contain **neither** keyword.
5. Zero accidental substring leaks (e.g., `STAGE` embedded inside `backstage`).
6. Every target message contains **1–9 words**, matching its stored `word_count`.
7. Final answer is a **6-digit string** matching the 6 target word counts in ascending message-ID order.

</details>

<details>
<summary><strong>Troubleshooting</strong></summary>

<br />

| Symptom | Resolution |
| :--- | :--- |
| `SESSION_SECRET is missing or too short` | Set `SESSION_SECRET` to at least 32 random characters in Vercel Environment Variables and redeploy. |
| Users redirected to `/` immediately | The session cookie expired or `SESSION_SECRET` was rotated. Sign back in with `College_ID`. |
| Missing table or RPC errors (`start_game_session`, `profiles`) | Confirm migrations `001`, `002`, and `003` have all been executed in the Supabase SQL Editor. |
| Slow API responses in production | Match Vercel's **Function Region** to your Supabase project's region and redeploy. |
| Timer appears paused after backgrounding a tab | The UI automatically re-syncs with `/api/game/state`; all submissions are validated against server time. |

</details>

<!-- Animated Waving Footer -->
<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&color=0:064E3B,45:111827,100:09090B&height=110&section=footer&text=CIPHER%20%2F%2F%2060%20%E2%80%A2%20BUILT%20WITH%20DISCIPLINE&fontSize=14&fontColor=A1A1AA&fontAlignY=74&animation=fadeIn" alt="CIPHER//60 Footer" />
