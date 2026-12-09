const excludedTopic = /\b(?:bitcoin|ethereum|solana|cryptocurrenc\w*|crypto|dogecoin|cardano|binance|btc|eth|xrp|bnb|doge|stablecoin\w*)\b|比特币|以太坊|加密货币|虚拟货币|数字货币|稳定币|狗狗币|币安|虚拟资产|暗号資産/i;
// JapanOffer AI dashboard news.
//
// GET /api/news — no login required. Returns today's top headlines for the
// Global Dashboard homepage "Today's top news" card.
//
// Sources are free public RSS feeds that need no key. They are fetched
// server-side in parallel (each with its own 8s timeout); one source failing
// never takes the others down. Titles and links are passed through verbatim
// — never translated or rewritten — and the summary is just the feed's own
// description as plain text, truncated to 140 characters (no AI rewriting).
//
// Never fabricates news: if every source fails, the endpoint still answers
// 200 with ok:false and an empty items list, and the frontend keeps its
// honest "not connected" state.
//
// Verified 2026-12-06 from the sandbox (HTTP 200, valid RSS 2.0, items with
// title/link/pubDate/description, pubDates from today):
//   - NYT World ......... https://rss.nytimes.com/services/xml/rss/nyt/World.xml
//   - Al Jazeera ........ https://www.aljazeera.com/xml/rss/all.xml
//   - CNA Latest News ... https://www.channelnewsasia.com/rssfeeds/8395986
//   - SCMP News ......... https://www.scmp.com/rss/91/feed
// Deliberately NOT used: BBC / The Guardian / DW / Euronews / France 24
// (the sandbox egress proxy refuses the CONNECT tunnel, so they could not be
// verified from here); Reuters (its rssFeed endpoints answer 401);
// Xinhua's world feed (stale — newest items are from 2018); NHK World
// (no public RSS feed any more — the old feed URLs 404). No RSSHub or other
// third-party aggregator.

const SOURCES = [
  {
    name: "NYT World",
    url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml",
  },
  {
    name: "Al Jazeera",
    url: "https://www.aljazeera.com/xml/rss/all.xml",
  },
  {
    name: "CNA",
    url: "https://www.channelnewsasia.com/rssfeeds/8395986",
  },
  {
    name: "SCMP",
    url: "https://www.scmp.com/rss/91/feed",
  },
];

const MAX_ITEMS = 5;
const SUMMARY_MAX = 140;
const CACHE_MS = 10 * 60 * 1000; // 10 minutes, in memory
const FETCH_TIMEOUT_MS = 8000;

let cache = { at: 0, payload: null };

async function fetchWithTimeout(url, ms = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "JapanOfferAI-Dashboard/1.0" },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

// --- Tiny zero-dependency RSS parsing -------------------------------------

function decodeEntities(text) {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      try {
        return String.fromCodePoint(Number(code));
      } catch {
        return "";
      }
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, code) => {
      try {
        return String.fromCodePoint(parseInt(code, 16));
      } catch {
        return "";
      }
    });
}

function stripTags(text) {
  return text.replace(/<[^>]*>/g, " ");
}

function cleanText(text) {
  return decodeEntities(stripTags(text || ""))
    .replace(/\s+/g, " ")
    .trim();
}

function tagContent(block, tag) {
  const m = block.match(
    new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"),
  );
  return m ? m[1] : null;
}

function parseRss(xml, sourceName) {
  const items = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    const title = cleanText(tagContent(block, "title") || "");
    let link = cleanText(tagContent(block, "link") || "");
    if (!link) {
      // Atom-style <link href="..."/>
      const href = block.match(/<link[^>]*href=["']([^"']+)["']/i);
      if (href) link = href[1].trim();
    }
    if (!title || !link) continue;
    const rawDate = cleanText(tagContent(block, "pubDate") || "") ||
      cleanText(tagContent(block, "updated") || "");
    const parsed = rawDate ? new Date(rawDate) : null;
    const publishedAt =
      parsed && !isNaN(parsed.getTime()) ? parsed.toISOString() : null;
    const description = cleanText(tagContent(block, "description") || "");
    const summary =
      description.length > SUMMARY_MAX
        ? description.slice(0, SUMMARY_MAX - 1).trimEnd() + "…"
        : description;
    items.push({ title, source: sourceName, url: link, publishedAt, summary });
  }
  return items;
}

// --- Dedup + ranking -------------------------------------------------------

function normalizeTitle(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeUrl(url) {
  try {
    const u = new URL(url);
    u.search = "";
    u.hash = "";
    return u.toString().replace(/\/$/, "");
  } catch {
    return url.trim().toLowerCase();
  }
}

function pickTop(all) {
  const seen = new Set();
  const unique = [];
  for (const item of all) {
    const key =
      "t:" + normalizeTitle(item.title) + "|u:" + normalizeUrl(item.url);
    if (seen.has(key)) continue;
    // Also dedupe on title alone: the same wire story often appears under
    // slightly different (e.g. tracking-parameter) URLs across outlets.
    const titleKey = "t:" + normalizeTitle(item.title);
    if (seen.has(titleKey)) continue;
    seen.add(key);
    seen.add(titleKey);
    unique.push(item);
  }
  unique.sort((a, b) => {
    const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return tb - ta;
  });
  // Prefer items published in the last 24 hours ("today"); fill up with the
  // newest older items only if fewer than MAX_ITEMS are that fresh.
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const fresh = unique.filter(
    (i) => i.publishedAt && Date.parse(i.publishedAt) >= dayAgo,
  );
  const rest = unique.filter(
    (i) => !i.publishedAt || Date.parse(i.publishedAt) < dayAgo,
  );
  return fresh.concat(rest).slice(0, MAX_ITEMS);
}

// --- Handler ---------------------------------------------------------------

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (cache.payload && Date.now() - cache.at < CACHE_MS) {
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=300");
    return res.status(200).json({ ...cache.payload, cached: true });
  }

  const results = await Promise.all(
    SOURCES.map(async (source) => {
      try {
        const xml = await fetchWithTimeout(source.url);
        return { source: source.name, items: parseRss(xml, source.name) };
      } catch (error) {
        return {
          source: source.name,
          items: [],
          error: String((error && error.message) || error),
        };
      }
    }),
  );

  const okSources = results.filter((r) => !r.error).map((r) => r.source);
  const failed = results.filter((r) => r.error).map((r) => r.source);
  const allItems = results.flatMap((r) => r.items);
  const items = pickTop(allItems.filter(n=>!excludedTopic.test(JSON.stringify(n))));

  // Every upstream failed: still 200, ok:false, empty items — never invent
  // headlines and never 500.
  if (okSources.length === 0) {
    return res.status(200).json({
      ok: false,
      fetchedAt: new Date().toISOString(),
      items: [],
      sources: [],
      failed,
      error: "All news sources failed",
    });
  }

  const payload = {
    ok: true,
    fetchedAt: new Date().toISOString(),
    items,
    sources: okSources,
    failed,
  };
  cache = { at: Date.now(), payload };
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=300");
  return res.status(200).json({ ...payload, cached: false });
}
