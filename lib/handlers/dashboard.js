// JapanOffer AI dashboard market summary.
//
// GET /api/dashboard — no login required. Returns a compact market summary
// for the Global Dashboard homepage (BTC/ETH/SOL + watched US stocks).
//
// It is a server-side proxy to the finance-board standalone site's
// /api/market: that API sends no CORS headers, so the browser cannot call
// it directly. Server-to-server has no CORS problem.
//
// Never fabricates numbers: an item whose upstream fetch failed comes back
// with price: null and is listed in `failed`; the frontend shows an honest
// "data unavailable" state for it. If the whole upstream call fails, the
// endpoint still answers 200 with ok:false and every item failed.

const FINANCE_BOARD_API =
  "https://finance-board-ziwei-xu-s-projects.vercel.app/api/market";
const FINANCE_BOARD_URL =
  "https://finance-board-ziwei-xu-s-projects.vercel.app/";

const WATCH = [
  { code: "BTC", name: "比特币", type: "crypto" },
  { code: "ETH", name: "以太坊", type: "crypto" },
  { code: "SOL", name: "Solana", type: "crypto" },
  { code: "AAPL", name: "苹果", type: "stock" },
  { code: "NVDA", name: "英伟达", type: "stock" },
  { code: "TSLA", name: "特斯拉", type: "stock" },
  { code: "MSFT", name: "微软", type: "stock" },
];

const CACHE_MS = 120 * 1000;

let cache = { at: 0, payload: null };

async function fetchWithTimeout(url, ms = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "JapanOfferAI-Dashboard/1.0" },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function failedItems() {
  return WATCH.map((w) => ({
    code: w.code,
    name: w.name,
    type: w.type,
    price: null,
    chg1d: null,
    chg7d: null,
    lastBarDate: null,
    failed: true,
  }));
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (cache.payload && Date.now() - cache.at < CACHE_MS) {
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
    return res.status(200).json({ ...cache.payload, cached: true });
  }

  try {
    const data = await fetchWithTimeout(FINANCE_BOARD_API);
    const byCode = {};
    for (const item of data.items || []) byCode[item.code] = item;

    const items = WATCH.map((w) => {
      const it = byCode[w.code];
      if (!it || it.price == null) {
        return {
          code: w.code,
          name: w.name,
          type: w.type,
          price: null,
          chg1d: null,
          chg7d: null,
          lastBarDate: null,
          failed: true,
        };
      }
      return {
        code: w.code,
        name: it.name || w.name,
        type: it.type || w.type,
        price: it.price,
        chg1d: typeof it.chg1d === "number" ? it.chg1d : null,
        chg7d: typeof it.chg7d === "number" ? it.chg7d : null,
        lastBarDate: it.lastBarDate || null,
        failed: false,
      };
    });

    const payload = {
      ok: true,
      fetchedAt: data.fetchedAt || Date.now(),
      source: "finance-board",
      financeBoardUrl: FINANCE_BOARD_URL,
      items,
      failed: items.filter((i) => i.failed).map((i) => i.code),
      stale: !!data.stale,
    };
    cache = { at: Date.now(), payload };
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
    return res.status(200).json({ ...payload, cached: false });
  } catch (error) {
    return res.status(200).json({
      ok: false,
      fetchedAt: Date.now(),
      source: "finance-board",
      financeBoardUrl: FINANCE_BOARD_URL,
      items: failedItems(),
      failed: WATCH.map((w) => w.code),
      error: String((error && error.message) || error),
    });
  }
}
