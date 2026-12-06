// JapanOffer AI — Global Dashboard (homepage).
//
// Wires the live cards on the homepage Dashboard section:
//  - Markets: GET /api/dashboard (server-side proxy to the finance-board
//    API). Items that failed upstream render as "—" with an honest note;
//    nothing is invented.
//  - Jobs: GET /api/jobs (existing live endpoint). Demo rows from the
//    API's fallback are labelled "Demo".
//  - English / news / briefing / calendar / progress / goals / advice:
//    the English card is a plain link (progress lives in the english-3000
//    site's browser storage); the rest are "Not connected" until their
//    backends exist — no fake headlines, numbers or advice.
//
// Re-renders dynamic text when the language changes (any page's applyLang
// sets <html lang>; we observe it).

(function () {
  if (window.__japanofferDashboardLoaded) return;
  window.__japanofferDashboardLoaded = true;

  var LANG_KEY = "japanoffer_lang";

  var I18N = {
    en: {
      loading: "Loading…",
      failed: "Market data failed to load — open the finance board for the latest quotes.",
      partial: "Some quotes failed to load (Yahoo rate limit). Crypto is live.",
      delayed: "Stocks ~15 min delayed · crypto 24h · updated ",
      demo: "Demo",
      noJobs: "No new jobs right now.",
      jobsFailed: "Jobs failed to load — open the job search instead.",
    },
    zh: {
      loading: "加载中…",
      failed: "行情拉取失败，请稍后重试，或直接打开金融看板。",
      partial: "部分行情拉取失败（Yahoo 限流），加密货币正常。",
      delayed: "股票约 15 分钟延迟 · 币价实时 24h · 更新于 ",
      demo: "演示",
      noJobs: "暂无新职位。",
      jobsFailed: "职位加载失败，请直接打开岗位搜索。",
    },
    ja: {
      loading: "読み込み中…",
      failed: "相場データの取得に失敗しました。後でもう一度お試しください。",
      partial: "一部の相場取得に失敗しました（Yahoo の制限）。暗号資産は正常です。",
      delayed: "株式は約15分遅れ · 暗号資産は24時間リアルタイム · 更新：",
      demo: "デモ",
      noJobs: "新しい求人はありません。",
      jobsFailed: "求人の読み込みに失敗しました。求人検索を開いてください。",
    },
  };

  var marketCache = null;
  var jobsCache = null;

  function getLang() {
    try {
      var stored = localStorage.getItem(LANG_KEY);
      if (stored === "zh" || stored === "en" || stored === "ja") return stored;
    } catch (e) {}
    var htmlLang = (document.documentElement.lang || "en").toLowerCase();
    if (htmlLang.indexOf("zh") === 0) return "zh";
    if (htmlLang.indexOf("ja") === 0) return "ja";
    return "en";
  }

  function t(key) {
    var pack = I18N[getLang()] || I18N.en;
    return pack[key] || I18N.en[key] || key;
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtPrice(price) {
    if (price == null || isNaN(price)) return "—";
    if (price < 1) {
      return "$" + price.toFixed(4);
    }
    return (
      "$" +
      price.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  }

  function fmtChg(chg) {
    if (chg == null || isNaN(chg)) return "—";
    var sign = chg > 0 ? "+" : "";
    return sign + chg.toFixed(2) + "%";
  }

  function fmtTime(ts) {
    try {
      var d = new Date(ts);
      var lang = getLang() === "zh" ? "zh-CN" : getLang() === "ja" ? "ja-JP" : "en-GB";
      return d.toLocaleDateString(lang, { month: "2-digit", day: "2-digit" }) +
        " " +
        d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", hour12: false });
    } catch (e) {
      return "";
    }
  }

  function renderDate() {
    var el = document.getElementById("dashDate");
    if (!el) return;
    try {
      var lang = getLang() === "zh" ? "zh-CN" : getLang() === "ja" ? "ja-JP" : "en-GB";
      el.textContent = new Date().toLocaleDateString(lang, {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "long",
      });
    } catch (e) {
      el.textContent = "";
    }
  }

  function renderMarkets() {
    var box = document.getElementById("dashTickers");
    var note = document.getElementById("dashMarketsNote");
    if (!box) return;
    if (!marketCache) {
      box.innerHTML = '<p class="dash-loading">' + esc(t("loading")) + "</p>";
      if (note) note.textContent = "";
      return;
    }
    var items = marketCache.items || [];
    box.innerHTML = items
      .map(function (it) {
        var chg = it.chg1d;
        var cls = chg == null ? "" : chg >= 0 ? "up" : "down";
        var failed = it.failed || it.price == null;
        return (
          '<div class="dash-ticker' + (failed ? " is-failed" : "") + '">' +
          '<div class="dash-ticker-top"><span class="dash-ticker-code">' + esc(it.code) + "</span>" +
          '<span class="dash-ticker-name">' + esc(it.name || "") + "</span></div>" +
          '<div class="dash-ticker-price">' + esc(fmtPrice(it.price)) + "</div>" +
          '<div class="dash-ticker-chg ' + cls + '">' + esc(fmtChg(chg)) + "</div>" +
          "</div>"
        );
      })
      .join("");
    if (note) {
      if (!marketCache.ok || (marketCache.failed || []).length >= items.length) {
        note.textContent = t("failed");
      } else if ((marketCache.failed || []).length > 0) {
        note.textContent = t("partial");
      } else {
        note.textContent = t("delayed") + fmtTime(marketCache.fetchedAt);
      }
    }
  }

  function renderJobs() {
    var box = document.getElementById("dashJobsList");
    if (!box) return;
    if (!jobsCache) {
      box.innerHTML = '<p class="dash-loading">' + esc(t("loading")) + "</p>";
      return;
    }
    if (jobsCache.error) {
      box.innerHTML = '<p class="dash-empty">' + esc(t("jobsFailed")) + "</p>";
      return;
    }
    var jobs = (jobsCache.jobs || []).slice(0, 4);
    if (!jobs.length) {
      box.innerHTML = '<p class="dash-empty">' + esc(t("noJobs")) + "</p>";
      return;
    }
    box.innerHTML = jobs
      .map(function (job) {
        var isDemo = String(job.source || "").toLowerCase().indexOf("demo") !== -1;
        var href = job.url || "jobs-search.html";
        var external = /^https?:\/\//i.test(href);
        var score = typeof job.matchScore === "number" ? job.matchScore + "%" : "";
        return (
          '<a class="dash-job" href="' + esc(href) + '"' + (external ? ' target="_blank" rel="noopener"' : "") + ">" +
          '<div class="dash-job-top"><p class="dash-job-title">' + esc(job.title || "Untitled role") + "</p>" +
          (score ? '<span class="dash-job-score">' + esc(score) + "</span>" : "") +
          "</div>" +
          '<p class="dash-job-meta">' +
          esc(job.company || "") + " · " + esc(job.location || "") +
          (isDemo ? '<span class="dash-job-demo">' + esc(t("demo")) + "</span>" : "") +
          "</p></a>"
        );
      })
      .join("");
  }

  function renderAll() {
    renderDate();
    renderMarkets();
    renderJobs();
  }

  function loadMarkets() {
    fetch("/api/dashboard", { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        marketCache = data || { ok: false, items: [] };
        renderMarkets();
      })
      .catch(function () {
        marketCache = { ok: false, items: [], failed: ["BTC", "ETH", "SOL", "AAPL", "NVDA", "TSLA", "MSFT"] };
        renderMarkets();
      });
  }

  function loadJobs() {
    var url =
      "/api/jobs?query=" + encodeURIComponent("legal compliance business") +
      "&market=" + encodeURIComponent("Japan Singapore Hong Kong Remote");
    fetch(url, { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        jobsCache = data && Array.isArray(data.jobs) ? data : { error: true };
        renderJobs();
      })
      .catch(function () {
        jobsCache = { error: true };
        renderJobs();
      });
  }

  function init() {
    if (!document.getElementById("dashTickers")) return;
    renderAll();
    loadMarkets();
    loadJobs();

    window.addEventListener("japanoffer:languagechange", function () {
      setTimeout(renderAll, 60);
    });
    document.addEventListener(
      "change",
      function (e) {
        if (e.target && e.target.classList && e.target.classList.contains("lang-select")) {
          setTimeout(renderAll, 60);
        }
      },
      true
    );
    if ("MutationObserver" in window) {
      var lastLang = document.documentElement.lang;
      new MutationObserver(function () {
        if (document.documentElement.lang !== lastLang) {
          lastLang = document.documentElement.lang;
          setTimeout(renderAll, 60);
        }
      }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
