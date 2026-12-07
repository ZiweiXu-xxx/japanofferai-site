// VION waitlist API.
//
// POST /api/waitlist — public, no login. Saves one email to the
// `vion_waitlist` table (see supabase/migrations/20261207_vion_waitlist.sql)
// for the GENESIS EDITION launch notice. Routed through api/data.js
// (?route=waitlist) so no new Vercel Serverless Function is created
// (Hobby plan limit).
//
// Responses:
//   200 { ok: true }               — new subscription saved
//   200 { ok: true, already: true } — this email is already on the list
//   400 { error: "Invalid email address." }
//   405 { error: "Method not allowed" }
//   429 { error: "Too many requests. Please try again later." }
//   500 { error: "Could not save your email. Please try again later." }
//
// Auth: none — the table is written with the service-role key (which
// bypasses RLS); the table is never exposed directly to browser code and
// has NO open RLS policy. Upstream error bodies are never echoed to the
// client. Rate limiting is a best-effort in-memory per-IP bucket (serverless
// instances are ephemeral, so it does not survive a cold start).
//
// Required Vercel env vars:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
//   — keys are never sent to the client.

const MAX_EMAIL_LEN = 254;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ALLOWED_SOURCES = ["index", "book", "sample"];

// --- Best-effort per-IP rate limit: 10 requests / 60s -----------------------
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX = 10;
const buckets = new Map(); // ip -> { count, resetAt }

function rateLimited(ip) {
  const now = Date.now();
  const b = buckets.get(ip);
  if (!b || now >= b.resetAt) {
    buckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  b.count += 1;
  return b.count > RATE_MAX;
}

// --- Supabase REST helpers ---------------------------------------------------
// Same shape as lib/handlers/learning-progress.js: service-role key,
// upstream error bodies are never echoed to the client.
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

// Escape a value used inside a PostgREST ilike() pattern so % _ \ in an
// email cannot act as wildcards.
function escapeIlike(value) {
  return value.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
    const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(500).json({
        error: "Could not save your email. Please try again later."
      });
    }

    // Best-effort abuse guard (see header note).
    const forwarded = (req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    const ip = forwarded || req.socket?.remoteAddress || "unknown";
    if (rateLimited(ip)) {
      return res.status(429).json({ error: "Too many requests. Please try again later." });
    }

    // Vercel parses JSON bodies; accept a raw string body too.
    let body = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        body = null;
      }
    }
    if (!body || typeof body !== "object") body = {};

    const email = typeof body.email === "string" ? body.email.trim() : "";
    const source =
      typeof body.source === "string" && ALLOWED_SOURCES.includes(body.source)
        ? body.source
        : "index";

    if (!EMAIL_RE.test(email) || email.length > MAX_EMAIL_LEN) {
      return res.status(400).json({ error: "Invalid email address." });
    }

    // Already on the list? Case-insensitive match (the table also has a
    // unique index on lower(email), so a race still ends as "already").
    const lookup = await supabaseFetch(
      `${SUPABASE_URL}/rest/v1/vion_waitlist?select=email&email=ilike.${encodeURIComponent(escapeIlike(email))}&limit=1`,
      SUPABASE_SERVICE_ROLE_KEY
    );

    // Table not created yet (migration not run): PostgREST answers 404
    // (PGRST205, table not in the schema cache). That is a server setup
    // problem, not the visitor's fault — generic 500, no internals leaked.
    if (!lookup.ok && lookup.status === 404) {
      console.error("waitlist: table vion_waitlist not found (migration not run?)");
      return res.status(500).json({
        error: "Could not save your email. Please try again later."
      });
    }
    if (!lookup.ok) {
      console.error("waitlist: lookup failed", lookup.status);
      return res.status(500).json({
        error: "Could not save your email. Please try again later."
      });
    }
    if (Array.isArray(lookup.data) && lookup.data.length > 0) {
      return res.status(200).json({ ok: true, already: true });
    }

    const insert = await supabaseFetch(
      `${SUPABASE_URL}/rest/v1/vion_waitlist`,
      SUPABASE_SERVICE_ROLE_KEY,
      {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ email, source })
      }
    );

    // 409 = unique-violation on lower(email): a concurrent submit already
    // saved this address — report "already", not an error.
    if (!insert.ok && insert.status === 409) {
      return res.status(200).json({ ok: true, already: true });
    }
    if (!insert.ok) {
      console.error("waitlist: insert failed", insert.status);
      return res.status(500).json({
        error: "Could not save your email. Please try again later."
      });
    }

    return res.status(200).json({ ok: true });
  } catch (error) {
    // Never echo internal error details to the client.
    console.error("waitlist: unexpected error", error);
    return res.status(500).json({
      error: "Could not save your email. Please try again later."
    });
  }
}
