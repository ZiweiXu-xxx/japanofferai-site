// JapanOffer AI learning progress API.
//
// GET /api/learning-progress — requires login. Returns the signed-in
// user's english-3000 progress (synced from the english-3000 site) for
// the Global Dashboard "学习进度" card.
//
// Auth: the caller must send `Authorization: Bearer <Supabase access
// token>`, verified against Supabase Auth (/auth/v1/user) — the same
// pattern as api/analyze.js. Anonymous calls get 401.
//
// Data: the `learning_progress` table (see
// supabase/migrations/20261206_learning_progress.sql) holds one row per
// user: the whole progress object (mastered / unknown / studied /
// reviewed / day) as jsonb, plus a streak counter. It is read here with
// the service-role key (which bypasses RLS); the table is never exposed
// directly to the main site's browser code.
//
// Never fabricates numbers: when the table does not exist yet (migration
// not run) or the user has no row, the endpoint still answers 200 with
// ok:false and reason "no-progress-yet" — the frontend shows a "go learn
// English" prompt instead of an error.
//
// Required Vercel env vars:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
//   SUPABASE_PUBLISHABLE_KEY (SUPABASE_ANON_KEY is only a legacy fallback)
//   — used to verify the caller's access token and to read the table;
//   the keys are never sent to the client.

const TOTAL_SENTENCES = 3000;
const TOTAL_DAYS = 150;
const DAY_SIZE = 20;

// --- Supabase Auth verification (no SDK, plain fetch) -----------------------
// Same as api/analyze.js: verify the Bearer token against /auth/v1/user.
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
// Same shape as api/analyze.js: service-role key, upstream error bodies
// are never echoed to the client.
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

// --- Progress maths ----------------------------------------------------------
// Same logic as english-3000's dayDoneCount(): sentence ids are zero-padded
// ("0001".."3000"); day d covers ids (d-1)*20+1 .. d*20.
function sentenceId(n) {
  return String(n).padStart(4, "0");
}

function dayDoneCount(mastered, day) {
  const start = (day - 1) * DAY_SIZE + 1;
  let n = 0;
  for (let i = start; i < start + DAY_SIZE; i++) {
    if (mastered[sentenceId(i)]) n++;
  }
  return n;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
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

    const lookup = await supabaseFetch(
      `${SUPABASE_URL}/rest/v1/learning_progress?user_id=eq.${encodeURIComponent(authUser.id)}&select=user_id,state,streak,updated_at`,
      SUPABASE_SERVICE_ROLE_KEY
    );

    // Table not created yet (migration not run): PostgREST answers 404
    // (PGRST205, table not in the schema cache). That is "no progress
    // yet", not an error — the frontend shows its guidance state.
    if (!lookup.ok && lookup.status === 404) {
      return res.status(200).json({ ok: false, reason: "no-progress-yet" });
    }
    if (!lookup.ok) {
      console.error("learning-progress: lookup failed", lookup.status);
      return res.status(500).json({ error: "Could not read learning progress." });
    }

    const row = Array.isArray(lookup.data) ? lookup.data[0] : null;
    if (!row) {
      return res.status(200).json({ ok: false, reason: "no-progress-yet" });
    }

    const state = row.state && typeof row.state === "object" ? row.state : {};
    const mastered =
      state.mastered && typeof state.mastered === "object" ? state.mastered : {};
    const day = Math.max(1, Math.min(TOTAL_DAYS, Number(state.day) || 1));
    const masteredCount = Object.keys(mastered).length;
    const streak = Math.max(0, Number(row.streak) || 0);

    return res.status(200).json({
      ok: true,
      day,
      masteredCount,
      total: TOTAL_SENTENCES,
      todayDone: dayDoneCount(mastered, day),
      streak,
      updatedAt: row.updated_at || null
    });
  } catch (error) {
    // Never echo internal error details to the client.
    console.error("learning-progress: unexpected error", error);
    return res.status(500).json({ error: "Unexpected server error." });
  }
}
