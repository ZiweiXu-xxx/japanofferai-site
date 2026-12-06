// JapanOffer AI daily cron — ONE entry, internal dispatch (free tier).
//
// Architecture decision (2026-12-06, user-confirmed): Vercel Hobby allows
// at most one cron per day, and we stay on the free tier (no Pro upgrade).
// So ALL daily scheduled work runs through this single entry point and is
// dispatched internally, one task after another. Do NOT add a second cron
// in vercel.json and do NOT upgrade the plan for scheduling.
//
// Tasks (each isolated: one task failing never blocks the others):
//   1. jobs-import — the original job: import public jobs (POST
//      /api/import-public-jobs) + deactivate platform_items not seen for
//      30 days. Primary task; its failure still returns 502 like before.
//   2. briefing — fallback trigger for the AI daily briefing
//      (GET /api/briefing). The briefing's PRIMARY mechanism is on-demand
//      generation + same-day cache (see api/briefing.js): the first
//      dashboard visit of the day generates it. This cron call only makes
//      sure it also exists by morning even if nobody visited yet. The
//      briefing endpoint checks its own day cache first, so this call is a
//      no-op when today's briefing already exists. Until the briefing API
//      is deployed, the call 404s and is recorded as "skipped", never an
//      error.
//
// To add a future task (price reminders, weekly report, ...): write a
// `runXxx(ctx)` function that NEVER throws (catch everything, return a
// status object) and add one line to TASKS below. Never add a second cron.
//
// Timeout note (Vercel Hobby functions have a ~10s budget): the briefing
// generation (RSS + OpenAI) can take most of that, and this cron has
// already spent time on the import. So the briefing fetch uses a short
// 8s timeout: if it answers in time we record the confirmed outcome
// (generated/cached/skipped); if it times out we record "triggered" — the
// briefing invocation itself keeps running server-side and the result
// lands in the DB, so the next dashboard visit reads it from cache. The
// on-demand path remains the guarantee; this cron call is only a fallback.
//
// Authentication: Vercel sends `Authorization: Bearer <CRON_SECRET>` on
// cron invocations. The secret must be set in Vercel Environment Variables
// as CRON_SECRET (generate a long random string; never commit it).
// This endpoint is NOT reachable without that secret.
//
// Required Vercel env vars:
//   CRON_SECRET, ADMIN_PASSWORD
// Optional (for stale-job deactivation; skipped silently if missing):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_LEGACY_SERVICE_ROLE_KEY)

const crypto = require("crypto");

const STALE_AFTER_DAYS = 30;

// How long the cron waits for the briefing endpoint to answer before
// recording "triggered" (see the timeout note above). Keep it below the
// function budget so the cron itself still answers in time.
const BRIEFING_FETCH_TIMEOUT_MS = 8000;

function json(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

function clean(value) {
  return String(value || "").trim();
}

// Timing-safe comparison of the cron secret (SHA-256 first so the
// comparison is constant-time regardless of secret length).
function secretsMatch(provided, expected) {
  const a = crypto.createHash("sha256").update(String(provided || "")).digest();
  const b = crypto.createHash("sha256").update(String(expected || "")).digest();
  return crypto.timingSafeEqual(a, b);
}

async function fetchWithTimeout(url, options, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Set is_active=false for jobs not seen in STALE_AFTER_DAYS. Returns the
// number of affected rows, or null when Supabase is not configured.
// Failures are reported to the caller but do not fail the whole cron run.
async function deactivateStaleJobs() {
  const url = clean(process.env.SUPABASE_URL || process.env.JAPANOFFER_SUPABASE_URL);
  const key = clean(
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_LEGACY_SERVICE_ROLE_KEY ||
    ""
  );
  if (!url || !key) return null;

  const cutoff = new Date(Date.now() - STALE_AFTER_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const response = await fetch(
    `${url.replace(/\/+$/, "")}/rest/v1/platform_items?last_seen_at=lt.${encodeURIComponent(cutoff)}&is_active=eq.true`,
    {
      method: "PATCH",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=representation"
      },
      body: JSON.stringify({ is_active: false })
    }
  );

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Stale-job deactivation failed (HTTP ${response.status}): ${text.slice(0, 200)}`);
  }

  const rows = await response.json().catch(() => null);
  return Array.isArray(rows) ? rows.length : 0;
}

// --- Task 1: jobs import -----------------------------------------------------
// Reuses the existing importer instead of duplicating its logic. The call
// stays inside the same deployment; the admin password never leaves the
// server. Throws on import failure (the handler turns it into 502, as
// before); stale-job deactivation failures are non-fatal and reported.
async function runJobsImport(ctx) {
  const importUrl = `${ctx.baseUrl}/api/import-public-jobs`;

  const importResponse = await fetch(importUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      password: process.env.ADMIN_PASSWORD,
      maxPerKeyword: 5
    })
  });

  const importData = await importResponse.json().catch(() => ({}));
  if (!importResponse.ok) {
    console.error("cron: job import failed", importResponse.status, importData);
    const error = new Error("Job import failed.");
    error.status = importResponse.status;
    throw error;
  }

  let staleDeactivated = null;
  let staleError = null;
  try {
    staleDeactivated = await deactivateStaleJobs();
  } catch (error) {
    staleError = error.message;
    console.error("cron: stale deactivation failed", error);
  }

  return {
    ok: true,
    imported: importData.imported ?? null,
    rawCount: importData.rawCount ?? null,
    relevantCount: importData.relevantCount ?? null,
    errors: importData.errors || [],
    staleDeactivated,
    staleError
  };
}

// --- Task 2: AI daily briefing (fallback trigger) ----------------------------
// GETs the public /api/briefing endpoint, which generates today's briefing
// on demand if it is not already cached for the day. Never throws: every
// outcome (including "endpoint not deployed yet") is a status object.
// Possible statuses:
//   generated — the call generated today's briefing (cached:false)
//   cached    — today's briefing already existed (cached:true)
//   skipped   — briefing unavailable (no OpenAI key / no input / endpoint
//               not deployed yet); on-demand generation will retry later
//   triggered — the fetch timed out; the briefing invocation keeps running
//               server-side and the result lands in the DB for the next visit
//   failed    — unexpected error while calling the endpoint
async function runBriefingTrigger(ctx) {
  const briefingUrl = `${ctx.baseUrl}/api/briefing`;
  try {
    const response = await fetchWithTimeout(
      briefingUrl,
      { method: "GET", headers: { Accept: "application/json" } },
      BRIEFING_FETCH_TIMEOUT_MS
    );
    const data = await response.json().catch(() => ({}));
    if (response.status === 404) {
      return { status: "skipped", detail: "briefing endpoint not deployed yet (HTTP 404)" };
    }
    if (!response.ok) {
      return { status: "failed", detail: `briefing endpoint HTTP ${response.status}` };
    }
    if (data.ok === true) {
      return {
        status: data.cached ? "cached" : "generated",
        detail: data.briefing ? `headline: ${String(data.briefing.headline || "").slice(0, 120)}` : ""
      };
    }
    return { status: "skipped", detail: `briefing unavailable: ${data.reason || "unknown"}` };
  } catch (error) {
    if (error && error.name === "AbortError") {
      return {
        status: "triggered",
        detail: "fetch timed out; generation continues server-side, next visit reads the cache"
      };
    }
    console.error("cron: briefing trigger failed", error);
    return { status: "failed", detail: String((error && error.message) || error).slice(0, 200) };
  }
}

// Dispatch table: add future daily tasks here (reminders, weekly report,
// ...). Each run function must never throw; the dispatcher catches anyway.
const TASKS = [
  { name: "jobs-import", run: runJobsImport, primary: true },
  { name: "briefing", run: runBriefingTrigger }
];

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return json(res, 405, { ok: false, error: "Use GET." });
  }

  const secret = process.env.CRON_SECRET;
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length).trim() : "";

  if (!secret || !secretsMatch(token, secret)) {
    return json(res, 401, { ok: false, error: "Unauthorized." });
  }

  if (!process.env.ADMIN_PASSWORD) {
    return json(res, 500, { ok: false, error: "ADMIN_PASSWORD is not configured." });
  }

  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers.host;
  if (!host) {
    // Vercel always sends Host on real cron invocations; without it there
    // is no address to call back into, so fail loudly instead of fetching
    // https://undefined/...
    return json(res, 500, { ok: false, error: "Missing host header." });
  }
  const ctx = { baseUrl: `${proto}://${host}` };

  try {
    const results = {};
    let jobsResult = null;
    let jobsError = null;

    for (const task of TASKS) {
      try {
        const startedAt = Date.now();
        const result = await task.run(ctx);
        results[task.name] = { ...result, ms: Date.now() - startedAt };
        if (task.primary) jobsResult = result;
      } catch (error) {
        // The primary task (jobs import) keeps its old failure contract:
        // recorded here, reported as 502 below. Any other task failing is
        // impossible by construction (run fns never throw), but the
        // dispatcher guards anyway so one bad task can never kill the run.
        console.error(`cron: task ${task.name} failed`, error);
        results[task.name] = {
          ok: false,
          error: String((error && error.message) || error).slice(0, 200)
        };
        if (task.primary) {
          jobsError = error;
          jobsResult = null;
        }
      }
    }

    if (jobsError) {
      return json(res, 502, {
        ok: false,
        error: "Job import failed.",
        status: jobsError.status || null,
        tasks: results
      });
    }

    return json(res, 200, {
      ok: true,
      imported: jobsResult.imported ?? null,
      rawCount: jobsResult.rawCount ?? null,
      relevantCount: jobsResult.relevantCount ?? null,
      errors: jobsResult.errors || [],
      staleDeactivated: jobsResult.staleDeactivated ?? null,
      staleError: jobsResult.staleError ?? null,
      tasks: results
    });
  } catch (error) {
    console.error("cron: unexpected error", error);
    return json(res, 500, { ok: false, error: "Unexpected server error." });
  }
};
