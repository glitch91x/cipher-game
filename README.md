<div align="center">

<!-- Animated Hero Banner -->
<a href="https://your-app.vercel.app">
  <img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=700&size=34&duration=3000&pause=1200&color=F4F4F5&center=true&vCenter=true&width=680&height=70&lines=CIPHER+%2F%2F+60;60+MESSAGES.+2+KEYWORDS.+1+CODE.;SERVER-AUTHORITATIVE+CIPHER+GAME" alt="CIPHER//60 Animated Header" />
</a>

<p align="center">
  <strong>A dark-mode cyber-investigation puzzle game built with Next.js 15, TypeScript, and Supabase.</strong><br />
  Read 60 intercepted messages. Track down two target keywords. Extract the six-digit cipher before the clock runs out.
</p>

<!-- Live Deployment & Stack Badges -->
<p align="center">
  <a href="https://your-app.vercel.app">
    <img src="https://img.shields.io/badge/LIVE_DEMO-VERCEL-10B981?style=for-the-badge&logo=vercel&logoColor=09090B" alt="Live Demo on Vercel" />
  </a>
  <img src="https://img.shields.io/badge/Next.js-15-09090B?style=for-the-badge&logo=next.js&logoColor=F4F4F5" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3B82F6?style=for-the-badge&logo=typescript&logoColor=F4F4F5" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL-18181B?style=for-the-badge&logo=supabase&logoColor=10B981" alt="Supabase" />
  <img src="https://img.shields.io/badge/Tests-149_Unit_%7C_33_E2E-18181B?style=for-the-badge&logo=checkmarx&logoColor=10B981" alt="Tests Passing" />
</p>

<br />

<!-- Subtle Divider -->
<img src="https://capsule-render.vercel.app/api?type=rect&color=27272A&height=2" width="100%" />

</div>

## Overview

**CIPHER//60** is a full-stack, multiplayer-ready reading and deduction game. Players sign in with a unique username and 10-digit college ID, receive an unplayed 60-message conversation archive from a pool of **97 verified puzzles**, and race a server-controlled 30-minute countdown to crack a 6-digit code.

The repository is engineered in **two cleanly separated layers**:

1. **The Web Application** — Next.js 15 (App Router), React 19, Tailwind CSS, Framer Motion, and Supabase PostgreSQL. Features passwordless HMAC-signed sessions, multi-game session tracking, server-side answer validation, and a best-time leaderboard.
2. **The Puzzle Engine** — An independent TypeScript pre-generation, 18-rule validation, public/private splitting, and batch Supabase import pipeline.

---

## How the Game Works

Every puzzle is a realistic, chronological 60-message conversation between two participants—rendered in a clean, left-and-right dark messaging interface.

```text
  [1] Receive 2 Target Keywords     ──▶  e.g. "PUZZLE" & "ELEVATOR"
  [2] Scan All 60 Chat Messages     ──▶  Each keyword appears exactly 3 times (6 messages total)
  [3] Count Words in Each Message   ──▶  Count the words in each of those 6 target messages
  [4] Assemble the 6-Digit Cipher   ──▶  Keep chronological message order → submit at the OTP terminal
```

### Quick Example

| Message # | Excerpt | Keyword Match | Word Count |
| :---: | :--- | :---: | :---: |
| `#07` | *"Found the missing **PUZZLE** piece, finally!"* | `PUZZLE` | **6** |
| `#19` | *"Take the **ELEVATOR** to level five."* | `ELEVATOR` | **6** |
| `#34` | *"Is the **PUZZLE** box still locked?"* | `PUZZLE` | **6** |
| ... | *(3 more occurrences in chronological order)* | ... | `4`, `8`, `5` |

> **Final 6-Digit Code:** `666485` — entered in the six-digit verification terminal (`READY` or press `Enter`).

---

## Core Features

| Feature | What It Does |
| :--- | :--- |
| **Multi-Game Sessions (97 Puzzles)** | Play up to 97 unique puzzles on a single account. Players never receive the same puzzle twice, and only one active session can run at a time. |
| **Best-Time Leaderboard** | Ranks every player by their **fastest verified completion time** across all runs. Slower runs never overwrite a personal best; ties break by earliest completion timestamp. |
| **Server-Authoritative Clock** | Start and expiry timestamps live in PostgreSQL. Refreshing, switching tabs, logging out, or submitting wrong codes never resets the timer. |
| **Passwordless Access** | Instant onboarding with `User_Name` + `College_ID` (`202XXXXXXX`). Authenticated via HTTP-only, HMAC-SHA256 signed cookies. |
| **Zero-Leak Archive UI** | Target messages are never highlighted in the chat. Only the two target keyword strings are displayed in the side rail; answers and metadata never leave the server. |
| **Unlimited Retries (Rate-Limited)** | Wrong codes never end the run or reset the clock—players can return to the archive and retry while time remains (with a 10-per-10s anti-abuse throttle). |

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client ["Browser (Next.js App Router)"]
        UI["Auth / Rules / 60-Msg Chat / OTP Terminal / Leaderboard"]
    end

    subgraph Server ["Next.js Server (Route Handlers & RSC)"]
        Auth["HMAC-SHA256 Cookie Auth"]
        API["/api/game/start • state • submit"]
    end

    subgraph DB ["Supabase PostgreSQL (RLS Enabled)"]
        RPC["Atomic RPCs<br/>start_game_session<br/>complete_game_session<br/>get_player_best_times"]
        Pub[("puzzles_public<br/>(60 messages only)")]
        Priv[("puzzles_private<br/>(answers & targets)")]
        Sess[("game_attempts &<br/>answer_attempts")]
    end

    UI <-->|"HTTP-only Cookie + JSON<br/>(Zero Supabase keys in browser)"| Auth
    Auth --> API
    API -->|"Service Role Only"| RPC
    RPC --> Pub
    RPC --> Priv
    RPC --> Sess
```

---

## Design Language & Colour Grading

CIPHER//60 deliberately avoids cliché neon-cyberpunk clutter in favor of a sharp, understated dark-mode aesthetic inspired by modern engineering tools and encrypted messaging apps:

| Role | Hex | Usage |
| :--- | :---: | :--- |
| **Obsidian Canvas** | `#09090B` | Primary page background with subtle radial depth |
| **Surface Panels** | `#111114` | Navigation sidebar, control rail, and table headers |
| **Elevated Cards** | `#18181B` | Chat bubbles, OTP boxes, and stat cards |
| **Hairline Borders** | `#27272A` | Crisp 1px structural separation (`#3F3F46` on hover) |
| **Primary Ink** | `#F4F4F5` | High-contrast typography and primary CTAs |
| **Slate Blue Accent** | `#3B82F6` | Active navigation states and focus rings |
| **Signal Emerald** | `#10B981` | Live session indicator and verified completions |
| **Amber / Crimson** | `#F59E0B` / `#EF4444` | Low-time warnings, expired states, and invalid codes |

---

## Security & Anti-Cheat Model

- **Zero Browser Database Keys:** There are no `NEXT_PUBLIC_*` Supabase credentials anywhere in the app. All database reads and writes run exclusively on the server via the service role.
- **Strict Row Level Security (RLS):** Enabled across every table. `puzzles_private`, `profiles`, `game_attempts`, and `answer_attempts` deny all public/anon access by default.
- **Race-Condition Safe RPCs:** Starting a puzzle uses `pg_advisory_xact_lock` to guarantee one active session per user and zero duplicate puzzle assignments. Completing a puzzle uses `FOR UPDATE` row locking to prevent duplicate completions.
- **Constant-Time Verification:** Both HMAC session signatures and 6-digit answer checks use constant-time comparison. The correct answer is never returned in any API response—even on expiry.
- **Leaderboard Privacy:** Public standings display only `username`, `best completion time`, and `completion date`. `College_ID` is never exposed.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router, React 19, Route Handlers) |
| **Language** | TypeScript (`strict: true`) |
| **Styling & Motion** | Tailwind CSS, Geist Sans / Geist Mono, Framer Motion, Lucide Icons |
| **Database** | Supabase PostgreSQL (`@supabase/supabase-js` server-only + PL/pgSQL RPCs) |
| **Authentication** | Passwordless `College_ID` + HMAC-SHA256 signed HTTP-only cookies |
| **Deployment** | Vercel |
| **Testing** | Node Test Runner (`tsx`), TypeScript typecheck, End-to-End HTTP harness |

---

## Database Migrations

All schema changes are additive and live in `supabase/migrations/`:

| Migration | Purpose |
| :--- | :--- |
| `001_create_puzzle_tables.sql` | Creates `puzzles_public`, `puzzles_private`, `game_attempts`, and base RLS policies. |
| `002_profiles_and_game_sessions.sql` | Adds `profiles` (case-insensitive unique username + `202XXXXXXX` check), `answer_attempts`, and server timer columns. |
| `003_multi_session_best_times.sql` | Enables multi-game sessions per user (`game_attempts_one_active_per_user`), adds `abandoned` status, and creates atomic RPCs (`start_game_session`, `complete_game_session`, `get_player_progress`, `get_player_best_times`). |

---

## Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
```

Fill in `.env`:

```dotenv
SUPABASE_URL=[https://your-project.supabase.co](https://your-project.supabase.co)
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
SESSION_SECRET=a-random-string-of-at-least-32-characters
GAME_DURATION_MINUTES=30
```

```bash
# 3. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Testing & Verification

```bash
npm run typecheck              # Strict TypeScript check
npm test                       # 149 unit tests (validation, HMAC tokens, ranking, engine)
npm run build                  # Production build verification
node tests/support/e2e-app.mjs # 33 end-to-end HTTP tests against a local PostgREST mock
```

---

<details>
<summary><strong>Deep Dive: Routes & API Endpoints</strong></summary>

<br />

| Route | Description |
| :--- | :--- |
| `/` | Passwordless registration & login (`User_Name` + `College_ID`) |
| `/rules` | Mission briefing, progress tracker, and **Start New Game / Resume** hub |
| `/game` | 60-message left/right archive, live server countdown, and target keywords |
| `/game/answer` | 6-digit OTP verification terminal |
| `/result` | Run summary, personal best, rank, and **Play Another Puzzle** action |
| `/leaderboard` | Global best-time standings across all verified solvers |
| `POST /api/auth/register` | Validates and creates player profile + signed session cookie |
| `POST /api/auth/login` | Resumes existing account by `College_ID` |
| `POST /api/auth/logout` | Clears session cookie (preserves active game & history) |
| `POST /api/game/start` | Atomically resumes active session or assigns next unplayed puzzle |
| `GET /api/game/state` | Returns server time, expiry, attempt count, and target keywords |
| `POST /api/game/submit` | Server-side 6-digit validation and atomic session completion |

</details>

<details>
<summary><strong>Deep Dive: Puzzle Engine & 18-Rule Validator</strong></summary>

<br />

The pre-generation pipeline (`src/cipher/`) ensures zero LLM latency or non-determinism in production:

1. **Generate:** Create raw puzzles via `npm run generate:llm` (SmolLM2) or `npm run generate` (templates) into `cipher_puzzles.json`.
2. **Validate & Split:** Run `npm run generate:import` to enforce **18 independent validation rules** (exact 60 messages, 2 distinct keywords, 3 occurrences each, 1–9 words per target, zero embedded substring leaks like `STAGE` inside `backstage`, exact 6-digit string answer).
   - Outputs `puzzles_public.json` (safe message text only) and `puzzles_private.json` (gitignored).
3. **Import:** Run `npm run import:supabase` to batch-upsert verified puzzles into Supabase.

</details>

<details>
<summary><strong>Troubleshooting</strong></summary>

<br />

| Issue | Fix |
| :--- | :--- |
| `SESSION_SECRET is missing or too short` | Set `SESSION_SECRET` to 32+ random characters in `.env` / Vercel Env Vars. |
| Redirected to `/` immediately | Session cookie expired or `SESSION_SECRET` changed. Log in again. |
| Missing RPC or table errors | Run migrations `001`, `002`, and `003` in the Supabase SQL Editor. |
| High API latency on Vercel | Match your Vercel Function Region (**Settings → Functions**) to your Supabase database region. |

</details>

---

<div align="center">
  <sub>Built with discipline. No neon clichés. No client-side shortcuts.</sub>
</div>
