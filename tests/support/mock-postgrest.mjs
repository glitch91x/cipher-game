/**
 * Local, throwaway PostgREST stand-in used only by the end-to-end test script.
 * It mirrors the query surface this app uses (select/filter/order/limit,
 * insert/update, exact counts) and enforces the same uniqueness rules as the
 * migrations, so the real route handlers can be exercised without a database.
 *
 * Not part of the application runtime. Never imported by app code.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

const root = path.resolve(import.meta.dirname, "..", "..");
const publicSeed = JSON.parse(
  fs.readFileSync(path.join(root, "puzzles_public.json"), "utf8")
).puzzles;
const privateSeed = JSON.parse(
  fs.readFileSync(path.join(root, "puzzles_private.json"), "utf8")
).puzzles;

const TABLES = new Set([
  "puzzles_public",
  "puzzles_private",
  "profiles",
  "game_attempts",
  "answer_attempts",
]);

const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);
const ACTIVE_STATUSES = ["assigned", "in_progress", "submitted"];
const ALL_STATUSES = [...ACTIVE_STATUSES, "completed", "expired", "abandoned"];

function nowIso() {
  return new Date().toISOString();
}

let db;

function reset() {
  db = {
    puzzles_public: publicSeed.map((puzzle) => ({
      id: puzzle.id,
      messages: puzzle.messages,
      created_at: nowIso(),
    })),
    puzzles_private: privateSeed.map((puzzle) => ({
      puzzle_id: puzzle.id,
      keyword_1: puzzle.keywords.keyword1,
      keyword_2: puzzle.keywords.keyword2,
      correct_answer: puzzle.answer,
      target_metadata: { targets: puzzle.targets },
      created_at: nowIso(),
    })),
    profiles: [],
    game_attempts: [],
    answer_attempts: [],
  };
}

function pgError(message, code, status) {
  const error = new Error(message);
  error.pg = { code, message, details: null, hint: null };
  error.status = status;
  return error;
}

function value(raw) {
  if (raw === "null") return null;
  if (raw === "true") return true;
  if (raw === "false") return false;
  return raw;
}

function parseFilters(searchParams) {
  const filters = [];
  for (const [key, raw] of searchParams) {
    if (RESERVED.has(key)) continue;
    filters.push([key, raw]);
  }
  return filters;
}

function matches(row, [key, raw]) {
  const current = row[key];
  if (raw.startsWith("eq.")) return current === value(raw.slice(3));
  if (raw.startsWith("neq.")) return current !== value(raw.slice(4));
  if (raw.startsWith("gt.")) return current != null && current > value(raw.slice(3));
  if (raw.startsWith("gte.")) return current != null && current >= value(raw.slice(4));
  if (raw.startsWith("lt.")) return current != null && current < value(raw.slice(3));
  if (raw.startsWith("lte.")) return current != null && current <= value(raw.slice(4));
  if (raw.startsWith("in.(")) {
    const list = raw
      .slice(4, raw.endsWith(")") ? -1 : undefined)
      .split(",")
      .map((entry) => value(entry.replace(/^"|"$/g, "")));
    return list.includes(current);
  }
  if (raw === "is.null") return current == null;
  if (raw === "not.is.null") return current != null;
  if (raw.startsWith("is.")) return current === value(raw.slice(3));
  if (raw.startsWith("like.")) {
    const pattern = raw.slice(5).replace(/%/g, ".*").replace(/_/g, ".");
    return new RegExp(`^${pattern}$`).test(String(current ?? ""));
  }
  if (raw.startsWith("ilike.")) {
    const pattern = raw.slice(6).replace(/%/g, ".*").replace(/_/g, ".");
    return new RegExp(`^${pattern}$`, "i").test(String(current ?? ""));
  }
  throw new Error(`Unsupported mock filter: ${key}=${raw}`);
}

function parseOrder(searchParams) {
  return searchParams
    .getAll("order")
    .flatMap((entry) => entry.split(","))
    .filter(Boolean)
    .map((entry) => {
      const [column, ...options] = entry.split(".");
      const direction = options.find((option) => option === "asc" || option === "desc") ?? "asc";
      const nulls = options.find((option) => option === "nullsfirst" || option === "nullslast");
      return {
        column,
        asc: direction === "asc",
        nullsFirst: nulls ? nulls === "nullsfirst" : direction === "desc",
      };
    });
}

function compare(left, right, order) {
  const a = left[order.column];
  const b = right[order.column];
  if (a == null && b == null) return 0;
  if (a == null) return order.nullsFirst ? -1 : 1;
  if (b == null) return order.nullsFirst ? 1 : -1;
  if (a < b) return order.asc ? -1 : 1;
  if (a > b) return order.asc ? 1 : -1;
  return 0;
}

function project(row, select) {
  if (!select || select.trim() === "*") return row;
  const fields = select
    .split(",")
    .map((field) => field.trim())
    .filter(Boolean);
  const result = {};
  for (const field of fields) {
    if (field === "*") return row;
    result[field] = row[field];
  }
  return result;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8");
      if (!text) return resolve(null);
      try {
        resolve(JSON.parse(text));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function send(res, status, payload, headers = {}) {
  const body = payload === undefined ? "" : JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    ...headers,
  });
  res.end(body);
}

function contentRange(offset, pageLength, total) {
  if (pageLength === 0) return `*/${total}`;
  return `${offset}-${offset + pageLength - 1}/${total}`;
}

function applyInsert(table, input) {
  const row = { ...input };

  if (table === "profiles") {
    row.id ??= randomUUID();
    row.created_at ??= nowIso();
    if (typeof row.username !== "string" || !/^[A-Za-z][A-Za-z0-9_]{2,19}$/.test(row.username)) {
      throw pgError("profiles_username_format", "23514", 400);
    }
    if (typeof row.college_id !== "string" || !/^202[0-9]{7}$/.test(row.college_id)) {
      throw pgError("profiles_college_id_format", "23514", 400);
    }
    row.username_key = row.username.toLowerCase();
    if (db.profiles.some((profile) => profile.college_id === row.college_id)) {
      throw pgError("profiles_college_id_key", "23505", 409);
    }
    if (db.profiles.some((profile) => profile.username_key === row.username_key)) {
      throw pgError("profiles_username_key", "23505", 409);
    }
  }

  if (table === "game_attempts") {
    row.id ??= randomUUID();
    if (!ALL_STATUSES.includes(row.status)) {
      throw pgError("game_attempts_status_check", "23514", 400);
    }
    if (
      ACTIVE_STATUSES.includes(row.status) &&
      db.game_attempts.some(
        (attempt) =>
          attempt.user_id === row.user_id && ACTIVE_STATUSES.includes(attempt.status)
      )
    ) {
      throw pgError("game_attempts_one_active_per_user", "23505", 409);
    }
    if (
      db.game_attempts.some(
        (attempt) => attempt.user_id === row.user_id && attempt.puzzle_id === row.puzzle_id
      )
    ) {
      throw pgError("game_attempts_user_id_puzzle_id_key", "23505", 409);
    }
  }

  if (table === "answer_attempts") {
    row.id ??= randomUUID();
    row.created_at ??= nowIso();
  }

  db[table].push(row);
  return row;
}

function applyUpdate(table, rows, patch) {
  if (
    table === "game_attempts" &&
    patch.status !== undefined &&
    !ALL_STATUSES.includes(patch.status)
  ) {
    throw pgError("game_attempts_status_check", "23514", 400);
  }
  for (const row of rows) Object.assign(row, patch);
  return rows;
}

function rpcStartGameSession(body) {
  const userId = body?.p_user_id;
  const minutes = Math.max(5, Math.min(180, Number(body?.p_duration_minutes ?? 30) || 30));
  if (!userId) return { session: null, resumed: false, exhausted: false };

  const now = Date.now();
  for (const row of db.game_attempts) {
    if (row.user_id !== userId || !ACTIVE_STATUSES.includes(row.status)) continue;
    if (!row.expires_at) {
      const started = Number.isFinite(Date.parse(row.started_at))
        ? Date.parse(row.started_at)
        : now;
      row.expires_at = new Date(started + minutes * 60_000).toISOString();
    }
    if (Date.parse(row.expires_at) <= now) row.status = "expired";
  }

  const active = db.game_attempts
    .filter((row) => row.user_id === userId && ACTIVE_STATUSES.includes(row.status))
    .sort((a, b) => Date.parse(b.started_at ?? 0) - Date.parse(a.started_at ?? 0));

  if (active[0]) {
    return { session: active[0], resumed: true, exhausted: false };
  }

  const assigned = new Set(
    db.game_attempts.filter((row) => row.user_id === userId).map((row) => row.puzzle_id)
  );
  const candidates = db.puzzles_public.filter((puzzle) => !assigned.has(puzzle.id));
  if (candidates.length === 0) {
    return { session: null, resumed: false, exhausted: true };
  }

  const puzzle = candidates[Math.floor(Math.random() * candidates.length)];
  const started = new Date(now);
  const row = {
    id: randomUUID(),
    user_id: userId,
    puzzle_id: puzzle.id,
    started_at: started.toISOString(),
    submitted_at: null,
    submitted_answer: null,
    is_correct: false,
    status: "in_progress",
    expires_at: new Date(now + minutes * 60_000).toISOString(),
    completed_at: null,
    duration_ms: null,
  };
  db.game_attempts.push(row);
  return { session: row, resumed: false, exhausted: false };
}

function rpcCompleteGameSession(body) {
  const session = db.game_attempts.find(
    (row) => row.id === body?.p_session_id && row.user_id === body?.p_user_id
  );
  if (!session) return { outcome: "not_found" };
  if (session.status === "completed") return { outcome: "completed", session };
  if (!ACTIVE_STATUSES.includes(session.status)) {
    return { outcome: "inactive", session };
  }

  const now = Date.now();
  if (session.expires_at && Date.parse(session.expires_at) <= now) {
    session.status = "expired";
    return { outcome: "expired", session };
  }

  const secret = db.puzzles_private.find((row) => row.puzzle_id === session.puzzle_id);
  if (!secret || body?.p_submitted_answer !== secret.correct_answer) {
    return { outcome: "incorrect", session };
  }

  const completedAt = new Date(now).toISOString();
  session.status = "completed";
  session.is_correct = true;
  session.submitted_answer = body.p_submitted_answer;
  session.submitted_at = completedAt;
  session.completed_at = completedAt;
  session.duration_ms = Math.max(
    0,
    now - (Number.isFinite(Date.parse(session.started_at)) ? Date.parse(session.started_at) : now)
  );
  db.answer_attempts.push({
    id: randomUUID(),
    session_id: session.id,
    user_id: session.user_id,
    submitted_answer: body.p_submitted_answer,
    is_correct: true,
    created_at: completedAt,
  });
  return { outcome: "correct", session };
}

function rpcPlayerProgress(body) {
  const rows = db.game_attempts.filter((row) => row.user_id === body?.p_user_id);
  const played = new Set(rows.map((row) => row.puzzle_id)).size;
  const completed = rows.filter(
    (row) => row.status === "completed" && row.is_correct === true
  ).length;
  const total = db.puzzles_public.length;
  return [{ played, completed, total, exhausted: played >= total }];
}

function rpcPlayerBestTimes() {
  const best = new Map();
  for (const row of db.game_attempts) {
    if (
      row.status !== "completed" ||
      row.is_correct !== true ||
      row.duration_ms == null ||
      !row.completed_at
    ) {
      continue;
    }
    const current = best.get(row.user_id);
    if (
      !current ||
      row.duration_ms < current.duration_ms ||
      (row.duration_ms === current.duration_ms &&
        Date.parse(row.completed_at) < Date.parse(current.completed_at))
    ) {
      best.set(row.user_id, row);
    }
  }

  return [...best.values()]
    .map((row) => {
      const profile = db.profiles.find((entry) => entry.id === row.user_id);
      return profile
        ? {
            user_id: row.user_id,
            username: profile.username,
            duration_ms: row.duration_ms,
            completed_at: row.completed_at,
          }
        : null;
    })
    .filter(Boolean)
    .sort(
      (a, b) =>
        a.duration_ms - b.duration_ms ||
        Date.parse(a.completed_at) - Date.parse(b.completed_at)
    );
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  const prefer = String(req.headers.prefer ?? "");

  try {
    if (url.pathname === "/__test__/reset" && req.method === "POST") {
      reset();
      return send(res, 200, { ok: true });
    }

    if (url.pathname === "/__test__/dump" && req.method === "GET") {
      const table = url.searchParams.get("table");
      if (!table || !TABLES.has(table)) return send(res, 400, { error: "unknown table" });
      return send(res, 200, db[table]);
    }

    if (url.pathname === "/__test__/answer" && req.method === "GET") {
      const puzzleId = url.searchParams.get("puzzleId");
      const secret = db.puzzles_private.find((row) => row.puzzle_id === puzzleId);
      return secret
        ? send(res, 200, {
            answer: secret.correct_answer,
            keywords: [secret.keyword_1, secret.keyword_2],
          })
        : send(res, 404, { error: "not found" });
    }

    if (url.pathname === "/__test__/expire" && req.method === "POST") {
      const body = await readBody(req);
      const rows = db.game_attempts.filter((row) => row.user_id === body?.userId);
      for (const row of rows) row.expires_at = new Date(Date.now() - 1000).toISOString();
      return send(res, 200, { updated: rows.length });
    }

    if (url.pathname === "/__test__/rewind" && req.method === "POST") {
      const body = await readBody(req);
      const rows = db.game_attempts.filter(
        (row) => row.user_id === body?.userId && ACTIVE_STATUSES.includes(row.status)
      );
      const ms = Number(body?.ms ?? 60_000);
      for (const row of rows) {
        row.started_at = new Date(Date.parse(row.started_at) - ms).toISOString();
      }
      return send(res, 200, { updated: rows.length });
    }

    if (url.pathname === "/__test__/exhaust" && req.method === "POST") {
      const body = await readBody(req);
      const userId = body?.userId;
      if (!userId) return send(res, 400, { error: "userId is required" });
      const now = Date.now();
      const assigned = new Set(
        db.game_attempts
          .filter((row) => row.user_id === userId)
          .map((row) => row.puzzle_id)
      );
      const limit =
        body?.count == null ? Infinity : Math.max(0, Number(body.count) || 0);
      let created = 0;
      for (const puzzle of db.puzzles_public) {
        if (created >= limit) break;
        if (assigned.has(puzzle.id)) continue;
        db.game_attempts.push({
          id: randomUUID(),
          user_id: userId,
          puzzle_id: puzzle.id,
          started_at: new Date(now - 3_600_000).toISOString(),
          submitted_at: null,
          submitted_answer: null,
          is_correct: false,
          status: "expired",
          expires_at: new Date(now - 1_800_000).toISOString(),
          completed_at: null,
          duration_ms: null,
        });
        created += 1;
      }
      return send(res, 200, { created });
    }

    if (url.pathname.startsWith("/rest/v1/rpc/")) {
      if (req.method !== "POST") return send(res, 405, { error: "method not allowed" });
      const fn = url.pathname.slice("/rest/v1/rpc/".length);
      const body = (await readBody(req)) ?? {};
      if (fn === "start_game_session") return send(res, 200, rpcStartGameSession(body));
      if (fn === "complete_game_session") return send(res, 200, rpcCompleteGameSession(body));
      if (fn === "get_player_progress") return send(res, 200, rpcPlayerProgress(body));
      if (fn === "get_player_best_times") return send(res, 200, rpcPlayerBestTimes());
      return send(res, 404, {
        code: "PGRST202",
        message: `Could not find the function public.${fn} in the schema cache`,
      });
    }

    if (!url.pathname.startsWith("/rest/v1/")) {
      return send(res, 404, { error: "not found" });
    }

    const table = url.pathname.slice("/rest/v1/".length);
    if (!TABLES.has(table)) {
      return send(res, 404, {
        code: "PGRST205",
        message: `Could not find the table 'public.${table}' in the schema cache`,
      });
    }

    const select = url.searchParams.get("select") ?? "*";
    const filters = parseFilters(url.searchParams);
    const order = parseOrder(url.searchParams);
    const wantsCount = /count=(exact|planned|estimated)/.test(prefer);
    const returnRepresentation = /return=representation/.test(prefer);

    if (req.method === "GET" || req.method === "HEAD") {
      let rows = db[table].filter((row) => filters.every((filter) => matches(row, filter)));
      const total = rows.length;
      if (order.length > 0) {
        rows = [...rows].sort((a, b) => {
          for (const entry of order) {
            const result = compare(a, b, entry);
            if (result !== 0) return result;
          }
          return 0;
        });
      }

      const offset = Number(url.searchParams.get("offset") ?? 0) || 0;
      const limitParam = url.searchParams.get("limit");
      const limit = limitParam == null ? rows.length : Number(limitParam);
      const page = rows.slice(offset, offset + limit);

      const headers = {};
      if (wantsCount) headers["Content-Range"] = contentRange(offset, page.length, total);
      if (req.method === "HEAD") {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", ...headers });
        return res.end();
      }
      return send(
        res,
        200,
        page.map((row) => project(row, select)),
        headers
      );
    }

    if (req.method === "POST") {
      const body = await readBody(req);
      const inputs = Array.isArray(body) ? body : [body ?? {}];
      const inserted = [];
      for (const input of inputs) inserted.push(applyInsert(table, input));

      const headers = {};
      if (wantsCount) headers["Content-Range"] = contentRange(0, inserted.length, inserted.length);
      if (!returnRepresentation) {
        res.writeHead(201, { "Content-Type": "application/json; charset=utf-8", ...headers });
        return res.end();
      }
      return send(
        res,
        201,
        inserted.map((row) => project(row, select)),
        headers
      );
    }

    if (req.method === "PATCH") {
      const body = await readBody(req);
      const targets = db[table].filter((row) => filters.every((filter) => matches(row, filter)));
      const updated = applyUpdate(table, targets, body ?? {});
      if (!returnRepresentation) {
        res.writeHead(204, {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Range": `${updated.length}`,
        });
        return res.end();
      }
      return send(
        res,
        200,
        updated.map((row) => project(row, select)),
        wantsCount ? { "Content-Range": contentRange(0, updated.length, updated.length) } : {}
      );
    }

    if (req.method === "DELETE") {
      const targets = db[table].filter((row) => filters.every((filter) => matches(row, filter)));
      db[table] = db[table].filter((row) => !targets.includes(row));
      return send(res, 204, undefined);
    }

    return send(res, 405, { error: "method not allowed" });
  } catch (error) {
    if (error?.pg) {
      return send(res, error.status ?? 400, error.pg);
    }
    console.error("mock-postgrest error", error);
    return send(res, 500, { message: String(error?.message ?? error) });
  }
});

const port = Number(process.env.MOCK_PORT ?? 54321);
reset();
server.listen(port, "127.0.0.1", () => {
  console.log(`mock-postgrest listening on http://127.0.0.1:${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
