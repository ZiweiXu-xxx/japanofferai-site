const excludedTopic = /\b(?:bitcoin|ethereum|solana|cryptocurrenc\w*|crypto|dogecoin|cardano|binance|btc|eth|xrp|bnb|doge|stablecoin\w*)\b|比特币|以太坊|加密货币|虚拟货币|数字货币|稳定币|狗狗币|币安|虚拟资产|暗号資産/i;
// JapanOffer AI — AI daily briefing.
//
// GET /api/briefing — no login required. Returns one short AI briefing for
// today, built ONLY from real inputs fetched server-side:
//
//   1. RSS news (BBC World / BBC Business / The Guardian World — free,
//      no key) parsed with a zero-dependency in-file parser.
//   2. A market snapshot from the finance-board standalone site's
//      /api/market (same source as api/dashboard.js).
//
// Generation policy (do not weaken):
// - The model is told to use ONLY the inputs given, to keep facts and
//   outlook clearly separate, and never to invent numbers, quotes or
//   events. Every bullet names its source.
// - If there is no usable input at all (no news AND no market data), the
//   endpoint answers 200 with ok:false instead of generating anything.
// - One briefing per day: a stored row in `daily_briefings` (see
//   supabase/migrations/20261206_daily_briefings.sql) wins, backed by an
//   in-memory day cache. If the table does not exist yet (migration not
//   run), the endpoint degrades to the memory cache only — never a 500.
// - No cron: Vercel Hobby allows one cron per day and it is already used
//   by the job import. The briefing is generated on demand the first time
//   the Dashboard is visited each day, then served from the cache.
//
// Required Vercel env vars:
//   OPENAI_API_KEY (missing key -> 200 { ok:false,
//   reason:"briefing-unavailable" }, never a 500)
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (missing -> memory cache only)
// Upstream error bodies are never echoed to the client; they are only
// written to the server log.

const FINANCE_BOARD_API =
  "https://finance-board-ziwei-xu-s-projects.vercel.app/api/market";

const RSS_FEEDS = [
  { source: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { source: "BBC Business", url: "https://feeds.bbci.co.uk/news/business/rss.xml" },
  { source: "The Guardian World", url: "https://www.theguardian.com/world/rss" }
];

const MAX_ITEMS_PER_FEED = 4;
const MAX_NEWS_ITEMS = 10;

// --- rate limiting (in-memory, best-effort) ---------------------------------
const RATE_LIMITS = {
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
      headers: { "User-Agent": "JapanOfferAI-Briefing/1.0" }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response;
  } finally {
    clearTimeout(timer);
  }
}

// --- zero-dependency RSS parsing ---------------------------------------------
// Only the fields we need: title, link, pubDate, description. Handles
// CDATA sections and strips any HTML left in descriptions.
function decodeEntities(text) {
  return String(text || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function stripTags(text) {
  return decodeEntities(String(text || "").replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
}

function tagValue(block, tag) {
  const match = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i").exec(block);
  if (!match) return "";
  let value = match[1].trim();
  const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/.exec(value);
  if (cdata) value = cdata[1];
  return value;
}

function parseRss(xml, source) {
  const items = [];
  const itemRe = /<item[\s>]([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRe.exec(xml)) && items.length < MAX_ITEMS_PER_FEED) {
    const block = match[1];
    const title = stripTags(tagValue(block, "title")).slice(0, 200);
    if (!title) continue;
    items.push({
      title,
      link: stripTags(tagValue(block, "link")).slice(0, 500),
      publishedAt: stripTags(tagValue(block, "pubDate")).slice(0, 100),
      summary: stripTags(tagValue(block, "description")).slice(0, 300),
      source
    });
  }
  return items;
}

async function fetchNews() {
  const settled = await Promise.allSettled(
    RSS_FEEDS.map(async (feed) => {
      const res = await fetchWithTimeout(feed.url, 8000);
      const xml = await res.text();
      return parseRss(xml, feed.source);
    })
  );
  const items = [];
  const failedFeeds = [];
  settled.forEach((result, index) => {
    if (result.status === "fulfilled") {
      items.push(...result.value);
    } else {
      failedFeeds.push(RSS_FEEDS[index].source);
      console.error("briefing: RSS fetch failed", RSS_FEEDS[index].source, result.reason && result.reason.message);
    }
  });
  return { items: items.filter(n=>!excludedTopic.test(JSON.stringify(n))).slice(0, MAX_NEWS_ITEMS), failedFeeds };
}

// --- market snapshot (same upstream as api/dashboard.js) ----------------------
async function fetchMarket() {
  try {
    const res = await fetchWithTimeout(FINANCE_BOARD_API, 8000);
    const data = await res.json();
    const items = (data.items || [])
      .filter((item) => item && item.type === 'stock' && typeof item.price === 'number' && Number.isFinite(item.price) && item.price > 0 && item.ok !== false)
      .map((item) => ({
        code: item.code,
        price: item.price,
        chg1d: typeof item.chg1d === "number" ? item.chg1d : null,
        chg7d: typeof item.chg7d === "number" ? item.chg7d : null,
        lastBarDate: item.lastBarDate || null
      }));
    return { available: items.length > 0, items, fetchedAt: data.fetchedAt || Date.now() };
  } catch (error) {
    console.error("briefing: market fetch failed", error && error.message);
    return { available: false, items: [], fetchedAt: Date.now() };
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

// --- daily cache (in-memory, day-scoped) --------------------------------------
// Keyed by UTC date so a recycled serverless instance simply re-reads the
// database instead of regenerating. The DB row is the source of truth.
const memoryCache = new Map(); // date -> { briefing, sources }

function validBriefing(value) {
  if (!value || typeof value !== "object") return null;
  const headline = String(value.headline || "").trim();
  const bullets = Array.isArray(value.bullets)
    ? value.bullets.map((b) => String(b || "").trim()).filter(Boolean).slice(0, 6)
    : [];
  const marketNote = String(value.marketNote || "").trim();
  // A usable briefing needs a headline and at least 3 sourced bullets.
  if (!headline || bullets.length < 3 || !marketNote) return null;
  return { headline, bullets, marketNote, generatedAt: value.generatedAt || new Date().toISOString() };
}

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
    const date = todayUtc();

    // 1. Memory cache (today only).
    const cached = memoryCache.get(date);
    if (cached) {
      return res.status(200).json({
        ok: true,
        date,
        briefing: cached.briefing,
        sources: cached.sources,
        cached: true,
        cacheSource: "memory"
      });
    }

    const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
    const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseReady = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);

    // 2. Database: today's briefing already generated?
    if (supabaseReady) {
      const read = await supabaseFetch(
        `${SUPABASE_URL}/rest/v1/daily_briefings?date=eq.${date}&select=content,generated_at`,
        SUPABASE_SERVICE_ROLE_KEY
      );
      if (read.ok && Array.isArray(read.data) && read.data[0]) {
        const briefing = validBriefing(read.data[0].content);
        if (briefing && !excludedTopic.test(JSON.stringify(read.data[0].content))) {
          const sources = Array.isArray(read.data[0].content.sources)
            ? read.data[0].content.sources
            : [];
          memoryCache.set(date, { briefing, sources });
          return res.status(200).json({
            ok: true,
            date,
            briefing,
            sources,
            cached: true,
            cacheSource: "db"
          });
        }
      } else if (!read.ok) {
        // Table missing (migration not run yet) or another DB problem:
        // degrade to memory cache + fresh generation, never a 500.
        console.error("briefing: daily_briefings read failed", read.status);
      }
    }

    // 3. No OpenAI key -> honest unavailability, not a 500.
    const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
    if (!OPENAI_API_KEY) {
      return res.status(200).json({ ok: false, date, reason: "briefing-unavailable" });
    }

    // 4. Gather real inputs.
    const [{ items: news, failedFeeds }, market] = await Promise.all([
      fetchNews(),
      fetchMarket()
    ]);

    if (news.length === 0 && !market.available) {
      // Nothing real to base a briefing on: say so, do not invent news.
      return res.status(200).json({ ok: false, date, reason: "no-input" });
    }

    const marketLines = market.available
      ? market.items.map((item) => {
          const chg = item.chg1d == null ? "change unknown" : `${item.chg1d >= 0 ? "+" : ""}${item.chg1d}% (1d)`;
          return `${item.code}: ${item.price} (${chg})`;
        })
      : ["Market data unavailable today."];

    const prompt = `You are the daily briefing writer for JapanOffer AI, a platform for internationally-minded early-career professionals.

HARD RULES — breaking any of these makes the output unusable:
1. Use ONLY the news items and market lines given below. Do NOT add facts, numbers, dates, quotes or events from your own knowledge. Do not include cryptocurrency market coverage. If something is not in the inputs, do not mention it as fact.
2. Keep facts and outlook clearly separate: bullets describe what happened (with the source in parentheses); the marketNote may add one short, clearly-labelled outlook sentence starting with "Outlook:" only if the market data supports it.
3. Every bullet must end with its source in parentheses, e.g. "(BBC World)". Never invent a source.
4. Write in English. Keep it short: a headline under 15 words, 4-6 bullets of one sentence each, and a marketNote of at most 3 sentences.
5. If the market data is unavailable, the marketNote must say so plainly instead of guessing prices.
6. Return ONLY valid JSON, no markdown. Exact structure:
{
  "headline": "short headline",
  "bullets": ["one-sentence fact (Source)", "..."],
  "marketNote": "1-3 sentences about the market lines given, or that market data is unavailable"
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
              news: news.map((n) => ({
                title: n.title,
                summary: n.summary,
                source: n.source,
                publishedAt: n.publishedAt,
                link: n.link
              })),
              market: marketLines,
              failedFeeds
            })
          }
        ]
      })
    });

    if (!openaiResponse.ok) {
      // Do not echo the upstream error body to the client.
      console.error("briefing: OpenAI request failed", openaiResponse.status);
      return res.status(500).json({ error: "OpenAI request failed." });
    }

    const openaiData = await openaiResponse.json();
    const content = openaiData.choices?.[0]?.message?.content;
    if (!content) {
      return res.status(500).json({ error: "No briefing returned from OpenAI." });
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      console.error("briefing: OpenAI returned invalid JSON");
      return res.status(500).json({ error: "OpenAI returned invalid JSON." });
    }

    const briefing = validBriefing({ ...parsed, generatedAt: new Date().toISOString() });
    if (!briefing) {
      console.error("briefing: OpenAI output failed validation");
      return res.status(500).json({ error: "OpenAI returned an invalid briefing." });
    }

    const sources = news.map((n) => ({ title: n.title, source: n.source, link: n.link }));

    // 5. Store for the rest of the day (best-effort: a failed write must
    // not fail the response — the memory cache still prevents a second
    // generation on this instance).
    if (supabaseReady) {
      const stored = await supabaseFetch(
        `${SUPABASE_URL}/rest/v1/daily_briefings`,
        SUPABASE_SERVICE_ROLE_KEY,
        {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({
            date,
            content: { ...briefing, sources },
            generated_at: briefing.generatedAt
          })
        }
      );
      if (!stored.ok) {
        console.error("briefing: daily_briefings write failed", stored.status);
      }
    }

    memoryCache.set(date, { briefing, sources });
    return res.status(200).json({
      ok: true,
      date,
      briefing,
      sources,
      cached: false,
      cacheSource: "generated"
    });
  } catch (error) {
    // Never echo internal error details to the client.
    console.error("briefing: unexpected error", error);
    return res.status(500).json({ error: "Unexpected server error." });
  }
}
