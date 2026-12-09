const excludedTopic = /\b(?:bitcoin|ethereum|solana|cryptocurrenc\w*|crypto|dogecoin|cardano|binance|btc|eth|xrp|bnb|doge|stablecoin\w*)\b|比特币|以太坊|加密货币|虚拟货币|数字货币|稳定币|狗狗币|币安|虚拟资产|暗号資産/i;
// JapanOffer AI — AI personalised suggestions.
//
// GET /api/ai-suggestions — login REQUIRED. Returns 2-3 personalised
// suggestions for today, generated from real inputs only:
//
//   1. The user's own profile (`user_profiles`: full_name / headline /
//      target_market / career_direction / languages / bio — the same
//      fields the profile page saves, keyed by auth user id).
//   2. `learning_progress`, if that table exists (English-3000 progress
//      sync). If the table does not exist yet, it is skipped and the
//      response meta says so — never a 500.
//   3. A market snapshot from the finance-board standalone site's
//      /api/market (same source as api/dashboard.js).
//
// Generation policy (do not weaken):
// - Every suggestion must trace back to an input fact: each one carries
//   `basis` ("fact" = directly grounded in a stated input, "suggestion" =
//   a recommendation built on it) and `source` naming the input it came
//   from (e.g. "profile.target_market", "market.AAPL",
//   "learning_progress"). The model is told never to invent background,
//   qualifications or numbers the inputs do not contain.
// - Facts and recommendations are kept separate in the output: `basis`
//   marks which is which, so the frontend can render them differently.
// - Anonymous callers get 401 + { error: "Sign in required" } and no
//   suggestions at all — never a generic suggestion for a signed-out user.
// - One set per user per day: stored in `daily_suggestions` (see
//   supabase/migrations/20261206_daily_briefings.sql), backed by an
//   in-memory per-user day cache. If the table does not exist yet, the
//   endpoint degrades to the memory cache only — never a 500.
//
// Required Vercel env vars:
//   OPENAI_API_KEY (missing key -> 200 { ok:false,
//   reason:"suggestions-unavailable" }, never a 500)
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_PUBLISHABLE_KEY
//   (SUPABASE_ANON_KEY is only a legacy fallback for auth verification)
// Upstream error bodies are never echoed to the client; they are only
// written to the server log.

const FINANCE_BOARD_API =
  "https://finance-board-ziwei-xu-s-projects.vercel.app/api/market";

// --- rate limiting (in-memory, best-effort) ---------------------------------
const RATE_LIMITS = {
  perUser: { windowMs: 10 * 60 * 1000, max: 10 }, // 10 requests / user / 10 min
  perIp: { windowMs: 60 * 1000, max: 20 } // 20 requests / IP / min
};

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

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return (req.socket && req.socket.remoteAddress) || "unknown";
}

// --- Supabase Auth verification (no SDK, plain fetch — same as api/analyze.js)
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

// --- Supabase REST helpers (service role, no SDK — same as api/analyze.js) ---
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

// --- small helpers ------------------------------------------------------------
function todayUtc() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
}

async function fetchWithTimeout(url, ms = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "JapanOfferAI-Suggestions/1.0" }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchMarket() {
  try {
    const data = await fetchWithTimeout(FINANCE_BOARD_API, 8000);
    const items = (data.items || [])
      .filter((item) => item && item.type === 'stock' && typeof item.price === 'number' && Number.isFinite(item.price) && item.price > 0 && item.ok !== false)
      .map((item) => ({
        code: item.code,
        price: item.price,
        chg1d: typeof item.chg1d === "number" ? item.chg1d : null,
        chg7d: typeof item.chg7d === "number" ? item.chg7d : null,
        lastBarDate: item.lastBarDate || null
      }));
    return { available: items.length > 0, items };
  } catch (error) {
    console.error("ai-suggestions: market fetch failed", error && error.message);
    return { available: false, items: [] };
  }
}

// --- validation ----------------------------------------------------------------
function validSuggestions(value) {
  if (!value || !Array.isArray(value.suggestions)) return null;
  const suggestions = value.suggestions
    .filter((s) => s && typeof s === "object")
    .map((s) => ({
      title: String(s.title || "").trim().slice(0, 120),
      body: String(s.body || "").trim().slice(0, 600),
      basis: s.basis === "fact" ? "fact" : "suggestion",
      source: String(s.source || "").trim().slice(0, 120)
    }))
    .filter((s) => s.title && s.body && s.source)
    .slice(0, 3);
  // A usable set has 2-3 traceable suggestions.
  if (suggestions.length < 2) return null;
  return { suggestions };
}

// --- daily cache (in-memory, keyed user+date) ---------------------------------
const memoryCache = new Map(); // `${userId}:${date}` -> { suggestions, meta }

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const clientIp = getClientIp(req);
  if (rateLimited(`ip:${clientIp}`, RATE_LIMITS.perIp)) {
    res.setHeader("Retry-After", "60");
    return res.status(429).json({ error: "Too many requests. Please try again in a minute." });
  }

  try {
    // Caller must be a signed-in Supabase user. Anonymous callers get no
    // suggestions at all — the frontend shows a sign-in prompt instead.
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return res.status(401).json({ error: "Sign in required" });
    }

    if (rateLimited(`user:${authUser.id}`, RATE_LIMITS.perUser)) {
      res.setHeader("Retry-After", "600");
      return res.status(429).json({ error: "Too many requests. Please try again later." });
    }

    const date = todayUtc();
    const cacheKey = `${authUser.id}:${date}`;

    // 1. Memory cache (today only, per user).
    const cached = memoryCache.get(cacheKey);
    if (cached) {
      return res.status(200).json({
        ok: true,
        date,
        suggestions: cached.suggestions,
        meta: { ...cached.meta, cached: true, cacheSource: "memory" },
        cached: true,
        cacheSource: "memory"
      });
    }

    const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
    const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseReady = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);

    // 2. Database: today's suggestions for this user already generated?
    if (supabaseReady) {
      const read = await supabaseFetch(
        `${SUPABASE_URL}/rest/v1/daily_suggestions?user_id=eq.${encodeURIComponent(authUser.id)}&date=eq.${date}&select=content,generated_at`,
        SUPABASE_SERVICE_ROLE_KEY
      );
      if (read.ok && Array.isArray(read.data) && read.data[0]) {
        const checked = validSuggestions(read.data[0].content);
        if (checked && !excludedTopic.test(JSON.stringify(read.data[0].content))) {
          const meta = (read.data[0].content && read.data[0].content.meta) || {};
          memoryCache.set(cacheKey, { suggestions: checked.suggestions, meta });
          return res.status(200).json({
            ok: true,
            date,
            suggestions: checked.suggestions,
            meta: { ...meta, cached: true, cacheSource: "db" },
            cached: true,
            cacheSource: "db"
          });
        }
      } else if (!read.ok) {
        // Table missing (migration not run yet) or another DB problem:
        // degrade to memory cache + fresh generation, never a 500.
        console.error("ai-suggestions: daily_suggestions read failed", read.status);
      }
    }

    // 3. No OpenAI key -> honest unavailability, not a 500.
    const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
    if (!OPENAI_API_KEY) {
      return res.status(200).json({ ok: false, date, reason: "suggestions-unavailable" });
    }

    // 4. Gather real inputs.
    let profile = null;
    let profileFound = false;
    let learningProgress = null;
    let learningProgressAvailable = false;

    if (supabaseReady) {
      const profileRead = await supabaseFetch(
        `${SUPABASE_URL}/rest/v1/user_profiles?user_id=eq.${encodeURIComponent(authUser.id)}&select=full_name,headline,target_market,career_direction,languages,bio`,
        SUPABASE_SERVICE_ROLE_KEY
      );
      if (profileRead.ok && Array.isArray(profileRead.data) && profileRead.data[0]) {
        profile = profileRead.data[0];
        profileFound = true;
      } else if (!profileRead.ok) {
        console.error("ai-suggestions: user_profiles read failed", profileRead.status);
      }

      // learning_progress may not exist yet (English-3000 sync is still
      // being wired up). A failed read means "no data", not an error.
      const learningRead = await supabaseFetch(
        `${SUPABASE_URL}/rest/v1/learning_progress?user_id=eq.${encodeURIComponent(authUser.id)}&select=*&order=updated_at.desc&limit=5`,
        SUPABASE_SERVICE_ROLE_KEY
      );
      if (learningRead.ok && Array.isArray(learningRead.data)) {
        learningProgressAvailable = true;
        learningProgress = learningRead.data;
      } else {
        console.error("ai-suggestions: learning_progress read failed (table may not exist yet)", learningRead.status);
      }
    }

    const market = await fetchMarket();

    const hasProfileFacts = Boolean(
      profile && (profile.headline || profile.target_market || profile.career_direction || profile.languages || profile.bio)
    );
    const hasLearningFacts = Boolean(learningProgress && learningProgress.length > 0);

    if (!hasProfileFacts && !hasLearningFacts && !market.available) {
      // Nothing real to personalise from: say so, do not invent a profile.
      return res.status(200).json({
        ok: false,
        date,
        reason: "no-input",
        meta: { profileFound, learningProgressAvailable, marketAvailable: false }
      });
    }

    const marketLines = market.available
      ? market.items.map((item) => {
          const chg = item.chg1d == null ? "change unknown" : `${item.chg1d >= 0 ? "+" : ""}${item.chg1d}% (1d)`;
          return `${item.code}: ${item.price} (${chg})`;
        })
      : ["Market data unavailable today."];

    const prompt = `You are the personalised suggestion writer for JapanOffer AI, a platform for internationally-minded early-career professionals.

HARD RULES — breaking any of these makes the output unusable:
1. Use ONLY the profile, learning progress and market lines given below. Do NOT invent background, qualifications, experience, numbers or events the inputs do not contain. Do not include cryptocurrency market coverage. If the profile is empty, say so in the suggestions' wording (e.g. suggest completing the profile) instead of guessing who the user is.
2. Keep facts and recommendations clearly separate: each suggestion carries "basis": "fact" when it restates something directly from the inputs, or "suggestion" when it is a recommendation built on an input. "source" must name the exact input it traces to, e.g. "profile.target_market", "profile.languages", "learning_progress", "market.AAPL".
3. Write in English. Return 2-3 suggestions. Each title under 12 words, each body 1-2 sentences, concrete and actionable.
4. Do not give legal, immigration, visa or financial advice. Do not predict prices or job outcomes.
5. Return ONLY valid JSON, no markdown. Exact structure:
{
  "suggestions": [
    { "title": "short title", "body": "1-2 sentence suggestion", "basis": "fact" | "suggestion", "source": "profile.target_market" }
  ]
}`;

    const openaiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: prompt },
          {
            role: "user",
            content: JSON.stringify({
              date,
              profile: profile || null,
              learningProgress: learningProgress || null,
              market: marketLines
            })
          }
        ]
      })
    });

    if (!openaiResponse.ok) {
      // Do not echo the upstream error body to the client.
      console.error("ai-suggestions: OpenAI request failed", openaiResponse.status);
      return res.status(500).json({ error: "OpenAI request failed." });
    }

    const openaiData = await openaiResponse.json();
    const content = openaiData.choices?.[0]?.message?.content;
    if (!content) {
      return res.status(500).json({ error: "No suggestions returned from OpenAI." });
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      console.error("ai-suggestions: OpenAI returned invalid JSON");
      return res.status(500).json({ error: "OpenAI returned invalid JSON." });
    }

    const checked = validSuggestions(parsed);
    if (!checked) {
      console.error("ai-suggestions: OpenAI output failed validation");
      return res.status(500).json({ error: "OpenAI returned invalid suggestions." });
    }

    const meta = {
      profileFound,
      learningProgressAvailable,
      learningProgressRows: learningProgress ? learningProgress.length : 0,
      marketAvailable: market.available
    };

    // 5. Store for the rest of the day (best-effort: a failed write must
    // not fail the response — the memory cache still prevents a second
    // generation on this instance).
    if (supabaseReady) {
      const stored = await supabaseFetch(
        `${SUPABASE_URL}/rest/v1/daily_suggestions`,
        SUPABASE_SERVICE_ROLE_KEY,
        {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({
            user_id: authUser.id,
            date,
            content: { ...checked, meta, generatedAt: new Date().toISOString() },
            generated_at: new Date().toISOString()
          })
        }
      );
      if (!stored.ok) {
        console.error("ai-suggestions: daily_suggestions write failed", stored.status);
      }
    }

    memoryCache.set(cacheKey, { suggestions: checked.suggestions, meta });
    return res.status(200).json({
      ok: true,
      date,
      suggestions: checked.suggestions,
      meta: { ...meta, cached: false, cacheSource: "generated" },
      cached: false,
      cacheSource: "generated"
    });
  } catch (error) {
    // Never echo internal error details to the client.
    console.error("ai-suggestions: unexpected error", error);
    return res.status(500).json({ error: "Unexpected server error." });
  }
}
