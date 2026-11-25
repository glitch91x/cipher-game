/**
 * End-to-end smoke test of the CIPHER//60 web app.
 *
 * Runs the real production build (next start) against a local PostgREST
 * stand-in, so registration, signed cookies, the server-authoritative timer,
 * answer verification, results and the leaderboard are all exercised over
 * HTTP. No external database is touched.
 *
 * Usage: node tests/support/e2e-app.mjs   (after npm run build)
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const BASE = "http://127.0.0.1:3210";
const MOCK = "http://127.0.0.1:54321";
const COOKIE = "cipher60_session";

const failures = [];
let passed = 0;

async function step(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (error) {
    failures.push({ name, error });
    console.error(`  FAIL  ${name}`);
    console.error(`        ${String(error?.message ?? error).split("\n").join("\n        ")}`);
  }
}

class Jar {
  constructor() {
    this.cookies = new Map();
  }

  absorb(response) {
    const raw = response.headers.getSetCookie?.() ?? [];
    for (const entry of raw) {
      const [pair, ...attributes] = entry.split(";");
      const index = pair.indexOf("=");
      if (index < 0) continue;
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      const expired = attributes.some((attr) => /max-age=0\b/i.test(attr.trim()));
      if (expired || value === "") this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  header() {
    return [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
  }
}

async function call(pathname, { method = "GET", body, jar, origin = BASE, redirect = "manual" } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (jar) {
    const cookie = jar.header();
    if (cookie) headers.Cookie = cookie;
  }
  if (origin) headers.Origin = origin;

  const response = await fetch(BASE + pathname, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect,
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (jar) jar.absorb(response);
  return { response, status: response.status, headers: response.headers, text, json };
}

async function attemptsFor(userId) {
  const dump = await fetch(`${MOCK}/__test__/dump?table=game_attempts`).then((res) => res.json());
  return dump
    .filter((row) => row.user_id === userId)
    .sort((a, b) => Date.parse(a.started_at ?? 0) - Date.parse(b.started_at ?? 0));
}

function activeRows(rows) {
  return rows.filter((row) =>
    ["assigned", "in_progress", "submitted"].includes(row.status)
  );
}

function visibleText(html) {
  return html.replace(/<!--.*?-->/g, "");
}

async function startMock() {
  const child = spawn(process.execPath, [path.join(ROOT, "tests", "support", "mock-postgrest.mjs")], {
    cwd: ROOT,
    env: { ...process.env, MOCK_PORT: "54321" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    output += chunk.toString();
  });

  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`${MOCK}/__test__/dump?table=profiles`);
      if (response.ok) return { child, output: () => output };
    } catch {
      // not up yet
    }
    await delay(100);
  }
  child.kill();
  throw new Error(`mock-postgrest did not start:\n${output}`);
}

async function startApp() {
  const child = spawn(
    process.execPath,
    [path.join(ROOT, "node_modules", "next", "dist", "bin", "next"), "start", "-p", "3210"],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        SUPABASE_URL: MOCK,
        SUPABASE_SERVICE_ROLE_KEY: "local-e2e-service-role",
        SESSION_SECRET: "cipher60-e2e-secret-".padEnd(64, "x"),
        GAME_DURATION_MINUTES: "30",
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    output += chunk.toString();
  });

  for (let attempt = 0; attempt < 240; attempt += 1) {
    try {
      const response = await fetch(`${BASE}/`);
      if (response.status < 500) return { child, output: () => output };
    } catch {
      // not up yet
    }
    await delay(250);
  }
  child.kill();
  throw new Error(`next start did not become ready:\n${output}`);
}

const mock = await startMock();
let app;

try {
  app = await startApp();

  await step("public access screen renders register and login fields", async () => {
    const { status, text } = await call("/");
    assert.equal(status, 200);
    assert.match(text, /User_Name/);
    assert.match(text, /College_ID/);
    assert.match(text, /CIPHER/);
  });

  const pilot = new Jar();
  let pilotUserId;
  let firstDuration = 0;

  await step("registration rejects an over-long college ID instead of truncating it", async () => {
    const { status, json } = await call("/api/auth/register", {
      method: "POST",
      body: { username: "Test_Pilot", collegeId: "20212345678" },
    });
    assert.equal(status, 400);
    assert.ok(json?.fieldErrors?.collegeId);
  });

  await step("registration rejects a username that does not start with a letter", async () => {
    const { status, json } = await call("/api/auth/register", {
      method: "POST",
      body: { username: "1badname", collegeId: "2021234567" },
    });
    assert.equal(status, 400);
    assert.ok(json?.fieldErrors?.username);
  });

  await step("registration creates a profile and an HTTP-only signed session cookie", async () => {
    const { status, json, response } = await call("/api/auth/register", {
      method: "POST",
      body: { username: "Test_Pilot", collegeId: "2021234567" },
      jar: pilot,
    });
    assert.equal(status, 201);
    assert.equal(json?.user?.username, "Test_Pilot");
    pilotUserId = json.user.id;
    const setCookie = response.headers.getSetCookie().join("\n");
    assert.match(setCookie, new RegExp(COOKIE));
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=lax/i);
    assert.match(setCookie, /Path=\//i);
    assert.ok(pilot.header().includes(COOKIE));
  });

  await step("registration is rejected when the college ID already exists", async () => {
    const { status, json } = await call("/api/auth/register", {
      method: "POST",
      body: { username: "Another_Name", collegeId: "2021234567" },
    });
    assert.equal(status, 409);
    assert.ok(json?.fieldErrors?.collegeId);
  });

  await step("usernames are unique case-insensitively", async () => {
    const { status, json } = await call("/api/auth/register", {
      method: "POST",
      body: { username: "test_pilot", collegeId: "2021234568" },
    });
    assert.equal(status, 409);
    assert.ok(json?.fieldErrors?.username);
  });

  await step("an authenticated visitor is sent from the access screen to the briefing", async () => {
    const { status, headers } = await call("/", { jar: pilot });
    assert.equal(status, 307);
    assert.equal(headers.get("location"), "/rules");
  });

  await step("the briefing shows the rules, duration, and entry control", async () => {
    const { status, text } = await call("/rules", { jar: pilot });
    assert.equal(status, 200);
    const clean = visibleText(text);
    assert.match(clean, /How to play CIPHER\/\/60/i);
    assert.match(clean, /minute limit/i);
    assert.match(clean, /Start new game/i);
    assert.match(clean, /0 \/ 97 puzzles played/i);
  });

  await step("protected pages and APIs reject anonymous requests", async () => {
    const game = await call("/game");
    assert.equal(game.status, 307);
    assert.equal(game.headers.get("location"), "/");

    for (const [pathname, method] of [
      ["/api/game/start", "POST"],
      ["/api/game/state", "GET"],
      ["/api/game/submit", "POST"],
    ]) {
      const result = await call(pathname, { method, body: method === "POST" ? {} : undefined });
      assert.equal(result.status, 401, `${pathname} should be 401, got ${result.status}`);
    }
  });

  await step("cross-site writes are refused", async () => {
    const { status } = await call("/api/game/start", {
      method: "POST",
      jar: pilot,
      origin: "https://evil.example",
    });
    assert.equal(status, 403);
  });

  let puzzleId;

  await step("starting a game creates one authoritative session", async () => {
    const first = await call("/api/game/start", { method: "POST", jar: pilot });
    assert.equal(first.status, 200);
    assert.equal("puzzleId" in first.json, false, "puzzle id must not reach the active API");
    assert.equal(first.json?.status, "in_progress");
    assert.equal(first.json?.resumed, false);
    assert.ok(Array.isArray(first.json?.keywords), "start returns the target keywords");
    assert.equal(first.json.keywords.length, 2);
    assert.ok(first.json.keywords.every((keyword) => typeof keyword === "string" && keyword.length > 0));
    assert.ok(first.json.remainingMs > 29 * 60_000, "remaining time should be about 30 minutes");
    assert.ok(first.json.remainingMs <= 30 * 60_000);

    const rows = await attemptsFor(pilotUserId);
    assert.equal(rows.length, 1, "exactly one session should be created");
    puzzleId = rows[0].puzzle_id;
    assert.match(puzzleId, /^P\d{3}$/);

    const second = await call("/api/game/start", { method: "POST", jar: pilot });
    assert.equal(second.status, 200);
    assert.equal(second.json.resumed, true);
    assert.equal(second.json.expiresAt, first.json.expiresAt, "expiry must not be reset");
    assert.equal((await attemptsFor(pilotUserId)).length, 1, "resume must not create a session");
  });

  await step("the archive page renders all 60 messages without solution data", async () => {
    const { status, text } = await call("/game", { jar: pilot });
    assert.equal(status, 200);
    const rendered = text.match(/aria-label="Message \d+ from/g)?.length ?? 0;
    assert.equal(rendered, 60, `expected 60 rendered messages, saw ${rendered}`);
    assert.ok(text.includes("Conversation Archive"));
    assert.equal(text.includes("correct_answer"), false);
    assert.equal(text.includes("target_metadata"), false);
    assert.equal(text.includes(puzzleId), false, "the archive page must not expose the archive id");

    const answerPage = await call("/game/answer", { jar: pilot });
    assert.equal(answerPage.status, 200);
    assert.equal(
      answerPage.text.includes(puzzleId),
      false,
      "the answer screen must not expose the archive id"
    );

    const secret = await fetch(`${MOCK}/__test__/answer?puzzleId=${puzzleId}`).then((res) => res.json());
    assert.equal(text.includes(secret.answer), false, "the correct answer must never reach the client");
    for (const keyword of secret.keywords) {
      assert.ok(text.includes(keyword), `the target keyword ${keyword} should be visible to the player`);
    }
  });

  await step("a wrong code is recorded and does not end the run", async () => {
    const { status, json } = await call("/api/game/submit", {
      method: "POST",
      jar: pilot,
      body: { answer: "000000" },
    });
    assert.equal(status, 200);
    assert.equal(json?.correct, false);
    assert.equal(json?.attempts, 1);

    const state = await call("/api/game/state", { jar: pilot });
    assert.equal(state.json?.status, "in_progress");
    assert.equal(state.json?.attempts, 1);
    assert.equal("puzzleId" in state.json, false, "state must not expose the puzzle id");
    assert.ok(state.json.remainingMs > 0);
  });

  await step("multiple wrong attempts are allowed", async () => {
    const { status, json } = await call("/api/game/submit", {
      method: "POST",
      jar: pilot,
      body: { answer: "111111" },
    });
    assert.equal(status, 200);
    assert.equal(json?.correct, false);
    assert.equal(json?.attempts, 2);
  });

  await step("the correct code completes the session with a server-recorded duration", async () => {
    const secret = await fetch(`${MOCK}/__test__/answer?puzzleId=${puzzleId}`).then((res) => res.json());
    const { status, json } = await call("/api/game/submit", {
      method: "POST",
      jar: pilot,
      body: { answer: secret.answer },
    });
    assert.equal(status, 200);
    assert.equal(json?.correct, true);
    assert.ok(json.durationMs >= 0);
    firstDuration = json.durationMs;

    const state = await call("/api/game/state", { jar: pilot });
    assert.equal(state.status, 404, "no active session remains after completion");

    const again = await call("/api/game/submit", {
      method: "POST",
      jar: pilot,
      body: { answer: secret.answer },
    });
    assert.equal(again.json?.alreadyCompleted, true);
  });

  await step("a completed player is redirected to the briefing from game screens", async () => {
    const game = await call("/game", { jar: pilot });
    assert.equal(game.status, 307);
    assert.equal(game.headers.get("location"), "/rules");

    const answer = await call("/game/answer", { jar: pilot });
    assert.equal(answer.status, 307);
    assert.equal(answer.headers.get("location"), "/rules");
  });

  await step("the result screen reports the verified completion and personal best", async () => {
    const { status, text } = await call("/result", { jar: pilot });
    assert.equal(status, 200);
    assert.match(text, /Archive closed/i);
    assert.match(text, /Test_Pilot/);
    assert.match(text, /Personal best/i);
    assert.match(text, /#1/);
    assert.equal(text.includes(puzzleId), false, "the result page must not expose the puzzle id");
  });

  let secondPuzzleId;

  await step("a completed player can start another unique puzzle", async () => {
    const next = await call("/api/game/start", { method: "POST", jar: pilot });
    assert.equal(next.status, 200);
    assert.equal(next.json.resumed, false);
    assert.equal("puzzleId" in next.json, false);

    const rows = await attemptsFor(pilotUserId);
    assert.equal(rows.length, 2, "the second run must be recorded independently");
    assert.equal(rows.filter((row) => row.status === "completed").length, 1);
    const active = activeRows(rows);
    assert.equal(active.length, 1, "only one active session is allowed");
    secondPuzzleId = active[0].puzzle_id;
    assert.notEqual(secondPuzzleId, puzzleId, "a puzzle must never be assigned twice");

    const result = await call("/result", { jar: pilot });
    assert.equal(result.status, 307);
    assert.equal(result.headers.get("location"), "/game");
  });

  await step("a slower run does not replace the personal best", async () => {
    await fetch(`${MOCK}/__test__/rewind`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: pilotUserId, ms: 600_000 }),
    });

    const secret = await fetch(`${MOCK}/__test__/answer?puzzleId=${secondPuzzleId}`).then((res) => res.json());
    const { status, json } = await call("/api/game/submit", {
      method: "POST",
      jar: pilot,
      body: { answer: secret.answer },
    });
    assert.equal(status, 200);
    assert.equal(json?.correct, true);
    assert.ok(json.durationMs > firstDuration, "the second run should be slower");

    const best = await fetch(`${MOCK}/rest/v1/rpc/get_player_best_times`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }).then((res) => res.json());
    const pilotBest = best.find((row) => row.user_id === pilotUserId);
    assert.equal(pilotBest.duration_ms, firstDuration, "the faster run must be preserved");

    const result = await call("/result", { jar: pilot });
    assert.equal(result.status, 200);
    assert.match(result.text, /Personal best/i);
    assert.equal(result.text.includes(secondPuzzleId), false);
  });

  await step("logging out and back in preserves history and the active session", async () => {
    const next = await call("/api/game/start", { method: "POST", jar: pilot });
    assert.equal(next.status, 200);
    const rows = await attemptsFor(pilotUserId);
    assert.equal(rows.length, 3);
    const active = activeRows(rows);
    assert.equal(active.length, 1);
    const startedAt = active[0].started_at;

    const historyJar = new Jar();
    const login = await call("/api/auth/login", {
      method: "POST",
      body: { collegeId: "2021234567" },
      jar: historyJar,
    });
    assert.equal(login.status, 200);

    const before = await call("/api/game/state", { jar: historyJar });
    assert.equal(before.status, 200);
    assert.equal(before.json.startedAt, startedAt);

    const out = await call("/api/auth/logout", { method: "POST", jar: historyJar });
    assert.equal(out.status, 200);

    const relogin = new Jar();
    await call("/api/auth/login", {
      method: "POST",
      body: { collegeId: "2021234567" },
      jar: relogin,
    });
    const after = await call("/api/game/state", { jar: relogin });
    assert.equal(after.status, 200);
    assert.equal(after.json.startedAt, startedAt, "logout must not reset the timer");
    assert.equal(after.json.status, "in_progress");
  });

  await step("the leaderboard lists the verified solver", async () => {
    const { status, text } = await call("/leaderboard", { jar: pilot });
    assert.equal(status, 200);
    assert.match(text, /Test_Pilot/);
    assert.match(text, /Solvers/);
  });

  const second = new Jar();

  await step("a second player is registered and starts their own archive", async () => {
    const registered = await call("/api/auth/register", {
      method: "POST",
      body: { username: "Test_Second", collegeId: "2021234569" },
      jar: second,
    });
    assert.equal(registered.status, 201);

    const started = await call("/api/game/start", { method: "POST", jar: second });
    assert.equal(started.status, 200);
    assert.equal("puzzleId" in started.json, false);
    assert.notEqual(started.json.expiresAt, null);

    const rows = await attemptsFor(registered.json.user.id);
    assert.equal(rows.length, 1);
    assert.match(rows[0].puzzle_id, /^P\d{3}$/);

    await fetch(`${MOCK}/__test__/expire`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: registered.json.user.id }),
    });
  });

  await step("an expired session is closed by the server and cannot accept codes", async () => {
    const game = await call("/game", { jar: second });
    assert.equal(game.status, 307);
    assert.equal(game.headers.get("location"), "/rules");

    const state = await call("/api/game/state", { jar: second });
    assert.equal(state.status, 404, "expired sessions are not active sessions");

    const submit = await call("/api/game/submit", {
      method: "POST",
      jar: second,
      body: { answer: "123456" },
    });
    assert.equal(submit.json?.expired, true);

    const result = await call("/result", { jar: second });
    assert.equal(result.status, 200);
    assert.match(result.text, /Time expired/i);
  });

  await step("expired players never appear on the leaderboard", async () => {
    const { text } = await call("/leaderboard", { jar: pilot });
    assert.equal(text.includes("Test_Second"), false);
    assert.equal(text.includes("Test_Pilot"), true);
  });

  const third = new Jar();

  await step("attempts are rate limited without resetting the clock", async () => {
    await call("/api/auth/register", {
      method: "POST",
      body: { username: "Test_Limit", collegeId: "2021234570" },
      jar: third,
    });
    const started = await call("/api/game/start", { method: "POST", jar: third });
    assert.equal(started.status, 200);

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const result = await call("/api/game/submit", {
        method: "POST",
        jar: third,
        body: { answer: "000000" },
      });
      assert.equal(result.status, 200, `attempt ${attempt + 1} should be accepted`);
    }

    const limited = await call("/api/game/submit", {
      method: "POST",
      jar: third,
      body: { answer: "000000" },
    });
    assert.equal(limited.status, 429);
    assert.ok(limited.json?.retryAfterMs > 0);
    assert.ok(limited.headers.get("retry-after"));
  });

  await step("concurrent start requests still produce exactly one session", async () => {
    const racer = new Jar();
    const registered = await call("/api/auth/register", {
      method: "POST",
      body: { username: "Test_Race", collegeId: "2021234571" },
      jar: racer,
    });
    assert.equal(registered.status, 201);

    const results = await Promise.all(
      Array.from({ length: 6 }, () => call("/api/game/start", { method: "POST", jar: racer }))
    );
    for (const result of results) assert.equal(result.status, 200);
    for (const result of results) assert.equal("puzzleId" in result.json, false);

    const rows = await attemptsFor(registered.json.user.id);
    assert.equal(rows.length, 1, "the unique index must prevent a second session");
    assert.equal(rows[0].status, "in_progress");
  });

  await step("a player who has used all 97 puzzles is blocked with a clear message", async () => {
    const exhausted = new Jar();
    const registered = await call("/api/auth/register", {
      method: "POST",
      body: { username: "Test_Full", collegeId: "2021234572" },
      jar: exhausted,
    });
    assert.equal(registered.status, 201);

    const seeded = await fetch(`${MOCK}/__test__/exhaust`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: registered.json.user.id }),
    }).then((res) => res.json());
    assert.equal(seeded.created, 97);

    const start = await call("/api/game/start", { method: "POST", jar: exhausted });
    assert.equal(start.status, 409);
    assert.equal(start.json?.exhausted, true);
    assert.match(start.json?.error ?? "", /All 97 puzzles/i);

    const rules = await call("/rules", { jar: exhausted });
    assert.equal(rules.status, 200);
    const clean = visibleText(rules.text);
    assert.match(clean, /All 97 puzzles played/i);
    assert.match(clean, /97 \/ 97 puzzles played/i);
  });

  await step("the final puzzle can still be resumed once all 97 are assigned", async () => {
    const last = new Jar();
    const registered = await call("/api/auth/register", {
      method: "POST",
      body: { username: "Test_Last", collegeId: "2021234573" },
      jar: last,
    });
    assert.equal(registered.status, 201);
    const userId = registered.json.user.id;

    const seeded = await fetch(`${MOCK}/__test__/exhaust`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, count: 96 }),
    }).then((res) => res.json());
    assert.equal(seeded.created, 96);

    const start = await call("/api/game/start", { method: "POST", jar: last });
    assert.equal(start.status, 200, "the 97th puzzle must still be assigned");
    assert.equal(start.json?.resumed, false);
    assert.ok(start.json?.expiresAt);

    const rules = await call("/rules", { jar: last });
    assert.equal(rules.status, 200);
    const clean = visibleText(rules.text);
    assert.match(clean, /Resume game/i, "an active final run must remain playable");
    assert.doesNotMatch(clean, /All 97 puzzles played/i);
    assert.match(clean, /97 \/ 97 puzzles played/i);

    const resume = await call("/api/game/start", { method: "POST", jar: last });
    assert.equal(resume.status, 200);
    assert.equal(resume.json?.resumed, true);
    assert.equal(resume.json?.expiresAt, start.json?.expiresAt, "resume must keep the clock");
    assert.equal((await attemptsFor(userId)).length, 97);
  });

  await step("login works by college ID and rejects unknown or mismatched credentials", async () => {
    const unknown = await call("/api/auth/login", {
      method: "POST",
      body: { collegeId: "2029999999" },
    });
    assert.equal(unknown.status, 401);

    const mismatched = await call("/api/auth/login", {
      method: "POST",
      body: { collegeId: "2021234567", username: "Someone_Else" },
    });
    assert.equal(mismatched.status, 401);

    const jar = new Jar();
    const success = await call("/api/auth/login", {
      method: "POST",
      body: { collegeId: "2021234567" },
      jar,
    });
    assert.equal(success.status, 200);
    assert.equal(success.json.user.username, "Test_Pilot");
    assert.ok(jar.header().includes(COOKIE));
  });

  await step("logout clears the cookie and re-locks the app", async () => {
    const jarl = new Jar();
    await call("/api/auth/login", {
      method: "POST",
      body: { collegeId: "2021234567" },
      jar: jarl,
    });
    const out = await call("/api/auth/logout", { method: "POST", jar: jarl });
    assert.equal(out.status, 200);
    assert.equal(jarl.header().includes(COOKIE), false);

    const rules = await call("/rules", { jar: jarl });
    assert.equal(rules.status, 307);
    assert.equal(rules.headers.get("location"), "/");
  });

  await step("unknown routes render the archive 404 page", async () => {
    const { status, text } = await call("/not-a-real-page");
    assert.equal(status, 404);
    assert.match(text, /not in the archive/i);
  });

  await step("API responses are never cached", async () => {
    const { headers } = await call("/api/game/state", { jar: pilot });
    assert.match(headers.get("cache-control") ?? "", /no-store/);
  });

  await step("the server never serves private puzzle columns", async () => {
    const dump = await fetch(`${MOCK}/__test__/dump?table=puzzles_private`).then((res) => res.json());
    assert.ok(dump.length >= 90);
    const { text } = await call("/rules", { jar: second });
    assert.equal(text.includes("correct_answer"), false);
    assert.equal(text.includes("target_metadata"), false);
  });

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length > 0) {
    console.error("\nServer output (tail):");
    console.error(app.output().slice(-4000));
    process.exitCode = 1;
  }
} catch (error) {
  console.error("E2E harness error:", error);
  if (app) console.error(app.output().slice(-4000));
  process.exitCode = 1;
} finally {
  app?.child.kill();
  mock.child.kill();
  await delay(500);
}
