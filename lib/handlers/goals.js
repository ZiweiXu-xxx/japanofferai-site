// JapanOffer AI — Daily goals API (Global Dashboard "今日目标" card).
//
// Security model: same as api/analyze.js — plain fetch, no SDK.
// - Requires a logged-in Supabase user: the caller must send
//   `Authorization: Bearer <Supabase access token>`. The token is verified
//   against Supabase Auth (/auth/v1/user); anonymous calls get 401.
// - All reads/writes go through Supabase REST with the service-role key,
//   so the tables need no permissive RLS policy (RLS is enabled, the
//   service role bypasses it, the anon key gets no access at all).
// - In-memory per-user rate limit (best-effort on serverless; buckets
//   reset when the function instance is recycled).
// - Upstream error bodies are never echoed to the client; they are only
//   written to the server log.
//
// Required Vercel env vars:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
//   SUPABASE_PUBLISHABLE_KEY (SUPABASE_ANON_KEY is only a legacy fallback)
//   — the publishable key is used only to verify the caller's access token
//   with Supabase Auth; the key itself is never sent to the client.
//
// Tables (see supabase/migrations/20261206_goals.sql — run it in the
// Supabase SQL Editor before this API can return real data):
//   daily_tasks (id, user_id, title, done, task_date, created_at)
//   user_goals  (id, user_id, title, target_date, created_at)
//
// Contract:
//   GET  /api/goals[?date=YYYY-MM-DD]
//        -> 200 { ok: true, date, tasks: [{id, title, done, createdAt}],
//                 goals: [{id, title, targetDate, createdAt}] }
//        -> 200 { ok: false, reason: "goals-table-missing" } when the
//           migration has not been applied yet (frontend keeps the card
//           as "暂未接入"; never a 500 for this case).
//   POST /api/goals  { title, kind: "task"|"goal", date?, targetDate? }
//        -> 201 { ok: true, task: {...} } or { ok: true, goal: {...} }
//   PATCH /api/goals { id, done }
//        -> 200 { ok: true, task: {...} } (daily_tasks only; a task that
//           belongs to another user returns 404, same as not found).

// --- rate limiting (in-memory, best-effort) ---------------------------------
const RATE_LIMIT = { windowMs: 60 * 1000, max: 30 }; // 30 requests / user / min

const buckets = new Map();

function rateLimited(key, { windowMs, max }) {
  const now = Date.now();
  const bucket = buckets.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + windowMs;
  }
  bucket.count += 1;
  buckets.set(key, bucket);
  return bucket.count > max;
}

// --- Supabase Auth verification (no SDK, plain fetch) -----------------------
// Same as api/analyze.js getAuthenticatedUser.
async function getAuthenticatedUser(req) {
  const authHeader = req.headers.authorization || "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match) return null;

  const token = match[1].trim();
  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !publishableKey || !token) return null;

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${token}`
      }
    });
    if (!res.ok) return null;
    const user = await res.json();
    if (!user || !user.id) return null;
    return user; // { id, email, ... }
  } catch {
    return null;
  }
}

// --- Supabase REST helpers ---------------------------------------------------
function supabaseHeaders(serviceKey) {
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json"
  };
}

async function supabaseFetch(url, serviceKey, options = {}) {
  const { headers: extraHeaders, ...rest } = options;
  const res = await fetch(url, {
    ...rest,
    headers: { ...supabaseHeaders(serviceKey), ...(extraHeaders || {}) }
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  return { ok: res.ok, status: res.status, data };
}

// PostgREST answers 404 with code PGRST205 when a table does not exist yet
// (migration not applied). That is a "not connected yet" state, not a crash.
function isTableMissing(result) {
  if (!result) return false;
  if (result.status === 404) return true;
  const code = result.data && result.data.code;
  return code === "PGRST205";
}

const TABLE_MISSING_BODY = { ok: false, reason: "goals-table-missing" };

// --- date helpers ------------------------------------------------------------
// "Today" is London time (Europe/London), matching the dashboard's day.
function londonToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function isValidDateString(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function readBody(req) {
  const body = req.body;
  if (!body) return {};
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return null; // invalid JSON
    }
  }
  if (typeof body === "object") return body;
  return null;
}

function formatTask(row) {
  return {
    id: row.id,
    title: row.title,
    done: Boolean(row.done),
    createdAt: row.created_at
  };
}

function formatGoal(row) {
  return {
    id: row.id,
    title: row.title,
    targetDate: row.target_date || null,
    createdAt: row.created_at
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST" && req.method !== "PATCH") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
    const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(500).json({
        error: "Server environment variables are missing."
      });
    }

    // Caller must be a signed-in Supabase user.
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return res.status(401).json({ error: "Sign in required" });
    }

    if (rateLimited(`user:${authUser.id}`, RATE_LIMIT)) {
      res.setHeader("Retry-After", "60");
      return res.status(429).json({ error: "Too many requests. Please try again in a minute." });
    }

    const userId = authUser.id;
    const tasksUrl = `${SUPABASE_URL}/rest/v1/daily_tasks`;
    const goalsUrl = `${SUPABASE_URL}/rest/v1/user_goals`;

    // --- GET: today's tasks + the user's goals ------------------------------
    if (req.method === "GET") {
      const rawDate = req.query && req.query.date;
      const date = rawDate === undefined ? londonToday() : rawDate;
      if (!isValidDateString(date)) {
        return res.status(400).json({ error: "Invalid date. Use YYYY-MM-DD." });
      }

      const [tasksRes, goalsRes] = await Promise.all([
        supabaseFetch(
          `${tasksUrl}?user_id=eq.${encodeURIComponent(userId)}&task_date=eq.${encodeURIComponent(date)}&select=id,title,done,created_at&order=created_at.asc`,
          SUPABASE_SERVICE_ROLE_KEY
        ),
        supabaseFetch(
          `${goalsUrl}?user_id=eq.${encodeURIComponent(userId)}&select=id,title,target_date,created_at&order=target_date.asc.nullsfirst&order=created_at.desc&limit=50`,
          SUPABASE_SERVICE_ROLE_KEY
        )
      ]);

      if (isTableMissing(tasksRes) || isTableMissing(goalsRes)) {
        return res.status(200).json(TABLE_MISSING_BODY);
      }
      if (!tasksRes.ok || !goalsRes.ok) {
        console.error("goals: GET lookup failed", tasksRes.status, goalsRes.status);
        return res.status(500).json({ error: "Could not load goals." });
      }

      return res.status(200).json({
        ok: true,
        date,
        tasks: (Array.isArray(tasksRes.data) ? tasksRes.data : []).map(formatTask),
        goals: (Array.isArray(goalsRes.data) ? goalsRes.data : []).map(formatGoal)
      });
    }

    const body = readBody(req);
    if (body === null) {
      return res.status(400).json({ error: "Invalid JSON body." });
    }

    // --- POST: add a task (today or a given date) or a goal -----------------
    if (req.method === "POST") {
      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (!title) {
        return res.status(400).json({ error: "Title is required." });
      }
      if (title.length > 200) {
        return res.status(400).json({ error: "Title must be 200 characters or fewer." });
      }
      if (body.kind !== "task" && body.kind !== "goal") {
        return res.status(400).json({ error: 'kind must be "task" or "goal".' });
      }

      if (body.kind === "task") {
        const taskDate =
          body.date === undefined || body.date === null ? londonToday() : body.date;
        if (!isValidDateString(taskDate)) {
          return res.status(400).json({ error: "Invalid date. Use YYYY-MM-DD." });
        }
        const created = await supabaseFetch(tasksUrl, SUPABASE_SERVICE_ROLE_KEY, {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            user_id: userId,
            title,
            done: false,
            task_date: taskDate
          })
        });
        if (isTableMissing(created)) {
          return res.status(200).json(TABLE_MISSING_BODY);
        }
        if (!created.ok || !Array.isArray(created.data) || !created.data[0]) {
          console.error("goals: task create failed", created.status);
          return res.status(500).json({ error: "Could not create task." });
        }
        return res.status(201).json({ ok: true, task: formatTask(created.data[0]) });
      }

      // kind === "goal"
      const targetDate =
        body.targetDate === undefined || body.targetDate === null ? null : body.targetDate;
      if (targetDate !== null && !isValidDateString(targetDate)) {
        return res.status(400).json({ error: "Invalid targetDate. Use YYYY-MM-DD." });
      }
      const created = await supabaseFetch(goalsUrl, SUPABASE_SERVICE_ROLE_KEY, {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          user_id: userId,
          title,
          target_date: targetDate
        })
      });
      if (isTableMissing(created)) {
        return res.status(200).json(TABLE_MISSING_BODY);
      }
      if (!created.ok || !Array.isArray(created.data) || !created.data[0]) {
        console.error("goals: goal create failed", created.status);
        return res.status(500).json({ error: "Could not create goal." });
      }
      return res.status(201).json({ ok: true, goal: formatGoal(created.data[0]) });
    }

    // --- PATCH: tick / untick a task (daily_tasks only) ----------------------
    // The task is looked up first and must belong to the caller; a task
    // owned by someone else returns 404, exactly like a missing task.
    if (typeof body.id !== "string" || !body.id.trim()) {
      return res.status(400).json({ error: "id is required." });
    }
    if (typeof body.done !== "boolean") {
      return res.status(400).json({ error: "done must be true or false." });
    }

    const found = await supabaseFetch(
      `${tasksUrl}?id=eq.${encodeURIComponent(body.id.trim())}&select=id,user_id,title,done,created_at`,
      SUPABASE_SERVICE_ROLE_KEY
    );
    if (isTableMissing(found)) {
      return res.status(200).json(TABLE_MISSING_BODY);
    }
    if (!found.ok) {
      console.error("goals: task lookup failed", found.status);
      return res.status(500).json({ error: "Could not update task." });
    }
    const row = Array.isArray(found.data) ? found.data[0] : null;
    if (!row || row.user_id !== userId) {
      return res.status(404).json({ error: "Task not found." });
    }

    const updated = await supabaseFetch(
      `${tasksUrl}?id=eq.${encodeURIComponent(row.id)}`,
      SUPABASE_SERVICE_ROLE_KEY,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ done: body.done })
      }
    );
    if (!updated.ok || !Array.isArray(updated.data) || !updated.data[0]) {
      console.error("goals: task update failed", updated.status);
      return res.status(500).json({ error: "Could not update task." });
    }
    return res.status(200).json({ ok: true, task: formatTask(updated.data[0]) });
  } catch (error) {
    // Never echo internal error details to the client.
    console.error("goals: unexpected error", error);
    return res.status(500).json({ error: "Unexpected server error." });
  }
}
