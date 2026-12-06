// JapanOffer AI economic calendar — today's events (London time) + latest
// released values.
//
// GET /api/econ — no login required. Feeds the "今日经济数据" card on the
// Global Dashboard homepage.
//
// Sources — both free, no key, verified reachable 2026-12-06:
// 1. ForexFactory / FairEconomy weekly calendar JSON — the schedule:
//    https://nfs.faireconomy.media/ff_calendar_thisweek.json
//    One JSON array: {title, country, date (ISO 8601, US Eastern offset),
//    impact ("High"|"Medium"|"Low"|"Holiday"), forecast, previous}.
//    Covers CPI, Non-Farm Payrolls, FOMC decisions and central-bank rate
//    decisions (verified: FOMC + US CPI in the 2026-12-06 week file).
//    Dates are converted to Europe/London before deciding what "today" is.
// 2. BLS public API v1 (no key) — the latest released values ONLY:
//    POST https://api.bls.gov/publicAPI/v1/timeseries/data/
//    CPI-U CUUR0000SA0, unemployment rate LNS14000000, nonfarm payrolls
//    CES0000000001. BLS returns historical series, NOT a schedule, so it
//    can only fill `latest`, never the event list. Unregistered quota is
//    25 requests/day, so all three series go in a single POST and the
//    result is cached 12h (the values change monthly at most).
//
// What did NOT make it (verified, not assumed):
// - FRED needs a free API key (no-key call returns 400 "api_key is not
//   set"); not registered, so not used.
// - Federal Reserve / ECB calendars are HTML pages with no machine-readable
//   JSON feed; scraping HTML is out of scope and the FairEconomy feed
//   already covers FOMC decisions.
// - No other free keyless calendar JSON was found that adds anything the
//   FairEconomy feed lacks.
//
// Never fabricates: a day with no scheduled events returns events: [];
// a source that is down is listed in `failed`; if both sources are down
// the endpoint still answers 200 with ok:false.

const CALENDAR_URL =
  "https://nfs.faireconomy.media/ff_calendar_thisweek.json";
const BLS_URL = "https://api.bls.gov/publicAPI/v1/timeseries/data/";

const BLS_SERIES = [
  { id: "CUUR0000SA0", indicator: "美国 CPI-U", unit: "index" },
  { id: "LNS14000000", indicator: "美国失业率", unit: "%" },
  { id: "CES0000000001", indicator: "美国非农就业人数", unit: "thousands" },
];

const CACHE_MS = 30 * 60 * 1000; // calendar: 30 min
const BLS_CACHE_MS = 12 * 60 * 60 * 1000; // BLS latest values: 12h (monthly data, 25 req/day quota)

const IMPACT_RANK = { High: 0, Medium: 1, Low: 2, Holiday: 3 };

let cache = { at: 0, payload: null };
let blsCache = { at: 0, latest: null, failed: false };

async function fetchWithTimeout(url, ms = 8000, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "JapanOfferAI-Econ/1.0", ...(options.headers || {}) },
      method: options.method || "GET",
      body: options.body,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// "YYYY-MM-DD" in the given timezone.
function tzDate(date, timeZone) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

// "HH:MM" in the given timezone.
function tzTime(date, timeZone) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

async function fetchCalendar(todayLondon) {
  const raw = await fetchWithTimeout(CALENDAR_URL);
  if (!Array.isArray(raw)) throw new Error("calendar: unexpected shape");
  const events = [];
  for (const item of raw) {
    if (!item || typeof item.title !== "string" || typeof item.date !== "string") continue;
    const when = new Date(item.date);
    if (Number.isNaN(when.getTime())) continue;
    // The feed stamps dates in US Eastern; "today" is judged in London.
    if (tzDate(when, "Europe/London") !== todayLondon) continue;
    const impact = typeof item.impact === "string" ? item.impact : "Low";
    events.push({
      time: tzTime(when, "Europe/London"),
      event: item.title,
      country: item.country || "",
      impact,
      forecast: typeof item.forecast === "string" ? item.forecast : "",
      previous: typeof item.previous === "string" ? item.previous : "",
    });
  }
  events.sort(
    (a, b) =>
      (IMPACT_RANK[a.impact] ?? 4) - (IMPACT_RANK[b.impact] ?? 4) ||
      a.time.localeCompare(b.time)
  );
  return events;
}

async function fetchBlsLatest() {
  if (blsCache.latest && Date.now() - blsCache.at < BLS_CACHE_MS) {
    return { latest: blsCache.latest, failed: false };
  }
  const year = String(new Date().getUTCFullYear());
  const data = await fetchWithTimeout(BLS_URL, 10000, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      seriesid: BLS_SERIES.map((s) => s.id),
      startyear: year,
      endyear: year,
    }),
  });
  const series = (data && data.Results && data.Results.series) || [];
  if (data.status !== "REQUEST_SUCCEEDED" || series.length === 0) {
    throw new Error(`BLS status: ${data.status || "unknown"}`);
  }
  const byId = {};
  for (const s of series) byId[s.seriesID] = s;
  const latest = [];
  for (const spec of BLS_SERIES) {
    const s = byId[spec.id];
    const rows = (s && s.data) || [];
    const row = rows.find((r) => r.latest === "true") || rows[0];
    if (!row || row.value == null) continue;
    // releasedAt is the reference period (e.g. "2026-10"): BLS series
    // responses carry no release date.
    latest.push({
      indicator: spec.indicator,
      value: row.value,
      unit: spec.unit,
      period: `${row.year}-${String(row.period).replace(/^M/, "").padStart(2, "0")}`,
      releasedAt: `${row.year}-${String(row.period).replace(/^M/, "").padStart(2, "0")}`,
    });
  }
  blsCache = { at: Date.now(), latest, failed: false };
  return { latest, failed: false };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (cache.payload && Date.now() - cache.at < CACHE_MS) {
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
    return res.status(200).json({ ...cache.payload, cached: true });
  }

  const todayLondon = tzDate(new Date(), "Europe/London");
  const [calResult, blsResult] = await Promise.allSettled([
    fetchCalendar(todayLondon),
    fetchBlsLatest(),
  ]);

  const failed = [];
  let events = [];
  let latest = [];
  if (calResult.status === "fulfilled") {
    events = calResult.value;
  } else {
    failed.push("faireconomy");
  }
  if (blsResult.status === "fulfilled") {
    latest = blsResult.value.latest;
  } else {
    failed.push("bls");
  }

  const bothDown = failed.length === 2;
  const payload = {
    ok: !bothDown,
    fetchedAt: Date.now(),
    date: todayLondon,
    timezone: "Europe/London",
    events,
    latest,
    sources: [
      "faireconomy (nfs.faireconomy.media/ff_calendar_thisweek.json)",
      "bls (api.bls.gov/publicAPI/v1, no key)",
    ],
    failed,
    ...(bothDown ? { error: "both economic data sources failed" } : {}),
  };

  if (!bothDown) cache = { at: Date.now(), payload };
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
  return res.status(200).json({ ...payload, cached: false });
}
