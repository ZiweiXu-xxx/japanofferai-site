// JapanOffer AI — Global Dashboard (homepage).
//
// Wires the live cards on the homepage Dashboard section:
//  - Markets: GET /api/dashboard (server-side proxy to the finance-board
//    API). Items that failed upstream render as "—" with an honest note;
//    nothing is invented.
//  - English: a plain link card (the English-3000 site); the learning
//    progress card below reads the same progress from Supabase.
//  - News: GET /api/news (free RSS: NYT World, Al Jazeera, CNA, SCMP).
//  - Briefing: GET /api/briefing (on-demand generation + same-day cache;
//    the first visit of the day generates, so it shows a "generating"
//    state while the request is in flight).
//  - Economic data: GET /api/econ (FairEconomy weekly calendar + BLS
//    latest values). A day with no scheduled events honestly says so.
//  - Learning progress: GET /api/learning-progress (login required).
//  - Goals: GET/POST/PATCH /api/goals (login required) — today's
//    checklist with tick-off and add.
//  - AI suggestions: GET /api/ai-suggestions (login required) — 2-3
//    suggestions, each labelled fact vs suggestion with its source.
//
// Jobs were removed from the homepage in the 2026-12-06 homepage simplify
// (the Jobs module card is the single homepage entry; /api/jobs still
// serves the jobs pages).
//
// Honest states only: a card that cannot show real data keeps a muted
// badge and says why — "Not connected" when its source is down,
// "Sign in required" when the card needs a login (the three login-gated
// cards below). Nothing is invented — no fake headlines, numbers or advice.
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
      live: "Live",
      soon: "Not connected",
      signinRequired: "Sign in required",
      signin: "Sign in →",
      newsFailed: "The news feed could not be reached. Please try again later.",
      econFailed: "Economic data could not be reached. Please try again later.",
      econNoEvents: "No major economic events scheduled for today.",
      econLatest: "Latest released values",
      briefingGenerating: "Generating today's briefing…",
      briefingFailed: "Today's briefing is not available right now. Please try again later.",
      briefingSources: "Sources: ",
      suggSignin: "Sign in to see AI suggestions personalised for you.",
      suggFailed: "Suggestions are not available right now. Please try again later.",
      suggEmpty: "No suggestions for today yet — complete your profile to get personalised ones.",
      fact: "Fact",
      suggestion: "Suggestion",
      sourceLabel: "Source: ",
      progressSignin: "Sign in to see your English learning progress.",
      progressEmpty: "No synced progress yet — start learning English and your progress will show here.",
      progressDay: "Day ",
      progressOf: " of 150",
      progressToday: "Today: ",
      progressMastered: "Mastered ",
      progressStreak: "Streak: ",
      progressDays: " days",
      progressOpen: "Continue learning →",
      goalsSignin: "Sign in to track today's tasks and goals.",
      goalsFailed: "Goals could not be loaded. Please try again later.",
      goalsEmpty: "No tasks yet today — add your first one below.",
      goalsLonger: "Longer-term goals",
      goalsAdded: "Task added.",
      goalsAddFailed: "Could not add the task. Please try again.",
      goalsToggleFailed: "Could not update the task. Please try again.",
    },
    zh: {
      loading: "加载中…",
      failed: "行情拉取失败，请稍后重试，或直接打开金融看板。",
      partial: "部分行情拉取失败（Yahoo 限流），加密货币正常。",
      delayed: "股票约 15 分钟延迟 · 币价实时 24h · 更新于 ",
      demo: "演示",
      live: "实时",
      soon: "暂未接入",
      signinRequired: "登录后查看",
      signin: "去登录 →",
      newsFailed: "新闻源暂时无法访问，请稍后再试。",
      econFailed: "经济数据暂时无法访问，请稍后再试。",
      econNoEvents: "今天没有安排重大经济事件。",
      econLatest: "最新公布值",
      briefingGenerating: "正在生成今日简报…",
      briefingFailed: "今日简报暂时无法生成，请稍后再试。",
      briefingSources: "来源：",
      suggSignin: "登录后查看为你生成的 AI 个性化建议。",
      suggFailed: "建议暂时无法生成，请稍后再试。",
      suggEmpty: "今天暂无建议——完善个人资料后可获得个性化建议。",
      fact: "事实",
      suggestion: "建议",
      sourceLabel: "来源：",
      progressSignin: "登录后查看你的英语学习进度。",
      progressEmpty: "暂无同步的学习进度——开始学英语后，进度会显示在这里。",
      progressDay: "第 ",
      progressOf: " / 150 天",
      progressToday: "今日：",
      progressMastered: "已掌握 ",
      progressStreak: "连续：",
      progressDays: " 天",
      progressOpen: "继续学习 →",
      goalsSignin: "登录后管理今日任务和目标。",
      goalsFailed: "目标加载失败，请稍后再试。",
      goalsEmpty: "今天还没有任务——在下方添加第一个吧。",
      goalsLonger: "长期目标",
      goalsAdded: "任务已添加。",
      goalsAddFailed: "添加任务失败，请重试。",
      goalsToggleFailed: "更新任务失败，请重试。",
    },
    ja: {
      loading: "読み込み中…",
      failed: "相場データの取得に失敗しました。後でもう一度お試しください。",
      partial: "一部の相場取得に失敗しました（Yahoo の制限）。暗号資産は正常です。",
      delayed: "株式は約15分遅れ · 暗号資産は24時間リアルタイム · 更新：",
      demo: "デモ",
      live: "ライブ",
      soon: "未接続",
      signinRequired: "ログインが必要です",
      signin: "ログイン →",
      newsFailed: "ニュースフィードにアクセスできませんでした。後でもう一度お試しください。",
      econFailed: "経済指標にアクセスできませんでした。後でもう一度お試しください。",
      econNoEvents: "本日予定されている重要な経済イベントはありません。",
      econLatest: "最新の公表値",
      briefingGenerating: "今日のブリーフィングを生成中…",
      briefingFailed: "今日のブリーフィングは現在利用できません。後でもう一度お試しください。",
      briefingSources: "出典：",
      suggSignin: "ログインすると、あなた向けの AI 提案が表示されます。",
      suggFailed: "提案は現在利用できません。後でもう一度お試しください。",
      suggEmpty: "本日の提案はまだありません。プロフィールを入力すると提案が表示されます。",
      fact: "事実",
      suggestion: "提案",
      sourceLabel: "出典：",
      progressSignin: "ログインすると、英語の学習進捗が表示されます。",
      progressEmpty: "同期された進捗はまだありません。英語学習を始めると、ここに進捗が表示されます。",
      progressDay: "Day ",
      progressOf: " / 150",
      progressToday: "今日：",
      progressMastered: "習得済み ",
      progressStreak: "連続：",
      progressDays: " 日",
      progressOpen: "学習を続ける →",
      goalsSignin: "ログインすると、今日のタスクと目標を管理できます。",
      goalsFailed: "目標を読み込めませんでした。後でもう一度お試しください。",
      goalsEmpty: "本日のタスクはまだありません。下から追加してください。",
      goalsLonger: "長期目標",
      goalsAdded: "タスクを追加しました。",
      goalsAddFailed: "タスクを追加できませんでした。もう一度お試しください。",
      goalsToggleFailed: "タスクを更新できませんでした。もう一度お試しください。",
    },
  };

  var marketCache = null;
  var newsCache = null;      // { state, items }
  var econCache = null;      // { state, events, latest }
  var briefingCache = null;  // { state, briefing, sources }
  var suggCache = null;      // { state, suggestions }
  var progressCache = null;  // { state, data }
  var goalsCache = null;     // { state, tasks, goals }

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

  function setBadge(id, live) {
    setBadgeState(id, live ? "live" : "soon");
  }

  // Three states: live data, source down ("Not connected"), or the card
  // needs a login ("Sign in required"). The login-gated cards
  // (suggestions, progress, goals) use "signin" so a built feature is
  // never mistaken for an unconnected one.
  function setBadgeState(id, state) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = state === "live" ? t("live") : state === "signin" ? t("signinRequired") : t("soon");
    el.classList.toggle("dash-badge-live", state === "live");
    el.classList.toggle("dash-badge-soon", state !== "live");
  }

  function signinHtml(promptKey) {
    return (
      '<p class="dash-empty">' + esc(t(promptKey)) + "</p>" +
      '<a class="dash-link" href="login.html">' + esc(t("signin")) + "</a>"
    );
  }

  // --- auth ---------------------------------------------------------------
  // The Supabase client is created by auth.js (loaded before this file on
  // index.html) as window.japanOfferAuth. No client / no session means
  // signed out — the login-gated cards show a sign-in prompt instead of
  // calling their APIs at all.
  function getAccessToken() {
    try {
      var client = window.japanOfferAuth;
      if (!client || !client.auth || !client.auth.getSession) return Promise.resolve(null);
      return client.auth.getSession().then(function (result) {
        var session = result && result.data && result.data.session;
        return session ? session.access_token : null;
      }).catch(function () { return null; });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  function apiFetch(path, token) {
    var headers = { Accept: "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    return fetch(path, { headers: headers }).then(function (r) {
      return r.json().then(function (data) {
        return { status: r.status, data: data };
      });
    });
  }

  // --- markets (unchanged) --------------------------------------------------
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

  // --- news -----------------------------------------------------------------
  function renderNews() {
    var box = document.getElementById("dashNewsBody");
    if (!box) return;
    setBadge("dashNewsBadge", newsCache && newsCache.state === "ok");
    if (!newsCache || newsCache.state === "loading") {
      box.innerHTML = '<p class="dash-loading">' + esc(t("loading")) + "</p>";
      return;
    }
    if (newsCache.state !== "ok" || !newsCache.items || !newsCache.items.length) {
      box.innerHTML = '<p class="dash-empty">' + esc(t("newsFailed")) + "</p>";
      return;
    }
    box.innerHTML =
      '<div class="dash-news-list">' +
      newsCache.items.slice(0, 5).map(function (it) {
        var meta = [it.source, it.publishedAt ? fmtTime(it.publishedAt) : ""]
          .filter(Boolean).join(" · ");
        return (
          '<a class="dash-news-item" href="' + esc(it.url) + '" target="_blank" rel="noopener">' +
          '<span class="dash-news-title">' + esc(it.title) + "</span>" +
          (meta ? '<span class="dash-news-meta">' + esc(meta) + "</span>" : "") +
          "</a>"
        );
      }).join("") +
      "</div>";
  }

  // --- economic data ----------------------------------------------------------
  function renderEcon() {
    var box = document.getElementById("dashEconBody");
    if (!box) return;
    setBadge("dashEconBadge", econCache && econCache.state === "ok");
    if (!econCache || econCache.state === "loading") {
      box.innerHTML = '<p class="dash-loading">' + esc(t("loading")) + "</p>";
      return;
    }
    if (econCache.state !== "ok") {
      box.innerHTML = '<p class="dash-empty">' + esc(t("econFailed")) + "</p>";
      return;
    }
    var html = "";
    var events = econCache.events || [];
    if (!events.length) {
      html += '<p class="dash-empty">' + esc(t("econNoEvents")) + "</p>";
    } else {
      html += '<div class="dash-econ-list">' + events.map(function (ev) {
        var impact = String(ev.impact || "Low");
        var cls = impact === "High" ? "dash-impact-high" : impact === "Medium" ? "dash-impact-medium" : "dash-impact-low";
        return (
          '<div class="dash-econ-event">' +
          '<span class="dash-econ-time">' + esc(ev.time || "") + "</span>" +
          '<span class="dash-econ-name">' + esc(ev.event || "") +
          (ev.country ? ' <span class="dash-econ-country">' + esc(ev.country) + "</span>" : "") +
          "</span>" +
          '<span class="dash-impact ' + cls + '">' + esc(impact) + "</span>" +
          "</div>"
        );
      }).join("") + "</div>";
    }
    var latest = econCache.latest || [];
    if (latest.length) {
      html += '<p class="dash-econ-label">' + esc(t("econLatest")) + "</p>" +
        '<div class="dash-econ-latest">' + latest.map(function (row) {
          return (
            '<div class="dash-econ-row">' +
            '<span class="dash-econ-indicator">' + esc(row.indicator || "") + "</span>" +
            '<span class="dash-econ-value">' + esc(row.value == null ? "—" : String(row.value)) +
            (row.unit ? " " + esc(row.unit) : "") +
            (row.period ? ' <span class="dash-econ-period">' + esc(row.period) + "</span>" : "") +
            "</span>" +
            "</div>"
          );
        }).join("") + "</div>";
    }
    box.innerHTML = html;
  }

  // --- AI daily briefing ------------------------------------------------------
  function renderBriefing() {
    var box = document.getElementById("dashBriefingBody");
    if (!box) return;
    setBadge("dashBriefingBadge", briefingCache && briefingCache.state === "ok");
    if (!briefingCache || briefingCache.state === "loading") {
      // First visit of the day generates the briefing on demand, so the
      // request itself is the generation — say so while it runs.
      box.innerHTML = '<p class="dash-loading">' + esc(t("briefingGenerating")) + "</p>";
      return;
    }
    if (briefingCache.state !== "ok" || !briefingCache.briefing) {
      box.innerHTML = '<p class="dash-empty">' + esc(t("briefingFailed")) + "</p>";
      return;
    }
    var b = briefingCache.briefing;
    var sources = briefingCache.sources || [];
    var names = [];
    sources.forEach(function (s) {
      if (s && s.source && names.indexOf(s.source) === -1) names.push(s.source);
    });
    box.innerHTML =
      '<p class="dash-briefing-headline">' + esc(b.headline || "") + "</p>" +
      '<ul class="dash-bullets">' +
      (b.bullets || []).map(function (line) {
        return "<li>" + esc(line) + "</li>";
      }).join("") +
      "</ul>" +
      (b.marketNote ? '<p class="dash-note">' + esc(b.marketNote) + "</p>" : "") +
      (names.length ? '<p class="dash-sources">' + esc(t("briefingSources")) + esc(names.join(" · ")) + "</p>" : "");
  }

  // --- AI suggestions (login required) ----------------------------------------
  function renderSuggestions() {
    var box = document.getElementById("dashSuggBody");
    if (!box) return;
    setBadgeState("dashSuggBadge", suggCache && suggCache.state === "ok" ? "live" : suggCache && suggCache.state === "signin" ? "signin" : "soon");
    if (!suggCache || suggCache.state === "loading") {
      box.innerHTML = '<p class="dash-loading">' + esc(t("loading")) + "</p>";
      return;
    }
    if (suggCache.state === "signin") {
      box.innerHTML = signinHtml("suggSignin");
      return;
    }
    if (suggCache.state !== "ok" || !suggCache.suggestions || !suggCache.suggestions.length) {
      box.innerHTML = '<p class="dash-empty">' +
        esc(suggCache.state === "empty" ? t("suggEmpty") : t("suggFailed")) + "</p>";
      return;
    }
    box.innerHTML =
      '<div class="dash-sugg-list">' +
      suggCache.suggestions.map(function (s) {
        var basis = s.basis === "fact" ? t("fact") : t("suggestion");
        var tagCls = s.basis === "fact" ? "dash-tag-fact" : "dash-tag-sugg";
        return (
          '<div class="dash-sugg">' +
          '<div class="dash-sugg-head"><strong>' + esc(s.title || "") + "</strong>" +
          '<span class="dash-tag ' + tagCls + '">' + esc(basis) + "</span></div>" +
          "<p>" + esc(s.body || "") + "</p>" +
          (s.source ? '<p class="dash-sugg-source">' + esc(t("sourceLabel")) + esc(s.source) + "</p>" : "") +
          "</div>"
        );
      }).join("") +
      "</div>";
  }

  // --- learning progress (login required) --------------------------------------
  function renderProgress() {
    var box = document.getElementById("dashProgressBody");
    if (!box) return;
    setBadgeState("dashProgressBadge", progressCache && progressCache.state === "ok" ? "live" : progressCache && progressCache.state === "signin" ? "signin" : "soon");
    if (!progressCache || progressCache.state === "loading") {
      box.innerHTML = '<p class="dash-loading">' + esc(t("loading")) + "</p>";
      return;
    }
    if (progressCache.state === "signin") {
      box.innerHTML = signinHtml("progressSignin");
      return;
    }
    if (progressCache.state !== "ok" || !progressCache.data) {
      // No synced progress yet: guidance, not an error.
      box.innerHTML =
        '<p class="dash-empty">' + esc(t("progressEmpty")) + "</p>" +
        '<a class="dash-link" href="https://english-3000-ziwei-xu-s-projects.vercel.app" target="_blank" rel="noopener">' +
        esc(t("progressOpen")) + "</a>";
      return;
    }
    var d = progressCache.data;
    var total = d.total || 3000;
    var mastered = d.masteredCount || 0;
    var pct = total > 0 ? Math.max(0, Math.min(100, Math.round((mastered / total) * 100))) : 0;
    box.innerHTML =
      '<div class="dash-progress-stats">' +
      '<span><strong>' + esc(t("progressDay")) + esc(d.day || 1) + esc(t("progressOf")) + "</strong></span>" +
      '<span>' + esc(t("progressStreak")) + esc(d.streak || 0) + esc(t("progressDays")) + "</span>" +
      "</div>" +
      '<div class="dash-progress-bar"><span style="width: ' + pct + '%"></span></div>' +
      '<p class="dash-progress-line">' +
      esc(t("progressToday")) + esc(d.todayDone || 0) + " / 20 · " +
      esc(t("progressMastered")) + esc(mastered) + " / " + esc(total) +
      "</p>" +
      '<a class="dash-link" href="https://english-3000-ziwei-xu-s-projects.vercel.app" target="_blank" rel="noopener">' +
      esc(t("progressOpen")) + "</a>";
  }

  // --- goals (login required) ---------------------------------------------------
  function renderGoals() {
    var box = document.getElementById("dashGoalsBody");
    var form = document.getElementById("dashGoalsForm");
    if (!box) return;
    setBadgeState("dashGoalsBadge", goalsCache && goalsCache.state === "ok" ? "live" : goalsCache && goalsCache.state === "signin" ? "signin" : "soon");
    if (form) form.style.display = goalsCache && goalsCache.state === "ok" ? "" : "none";
    if (!goalsCache || goalsCache.state === "loading") {
      box.innerHTML = '<p class="dash-loading">' + esc(t("loading")) + "</p>";
      return;
    }
    if (goalsCache.state === "signin") {
      box.innerHTML = signinHtml("goalsSignin");
      return;
    }
    if (goalsCache.state !== "ok") {
      box.innerHTML = '<p class="dash-empty">' + esc(t("goalsFailed")) + "</p>";
      return;
    }
    var tasks = goalsCache.tasks || [];
    var goals = goalsCache.goals || [];
    var html = "";
    if (!tasks.length) {
      html += '<p class="dash-empty">' + esc(t("goalsEmpty")) + "</p>";
    } else {
      html += '<div class="dash-tasks">' + tasks.map(function (task) {
        return (
          '<label class="dash-task' + (task.done ? " is-done" : "") + '">' +
          '<input type="checkbox" data-task-id="' + esc(task.id) + '"' +
          (task.done ? " checked" : "") + ">" +
          "<span>" + esc(task.title) + "</span>" +
          "</label>"
        );
      }).join("") + "</div>";
    }
    if (goals.length) {
      html += '<p class="dash-goals-label">' + esc(t("goalsLonger")) + "</p>" +
        '<div class="dash-goals-list">' + goals.slice(0, 5).map(function (g) {
          return (
            '<p class="dash-goal">' + esc(g.title) +
            (g.targetDate ? ' <span class="dash-goal-date">' + esc(g.targetDate) + "</span>" : "") +
            "</p>"
          );
        }).join("") + "</div>";
    }
    box.innerHTML = html;
  }

  function renderAll() {
    renderDate();
    renderMarkets();
    renderNews();
    renderEcon();
    renderBriefing();
    renderSuggestions();
    renderProgress();
    renderGoals();
  }

  // --- loaders ------------------------------------------------------------------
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

  function loadNews() {
    newsCache = { state: "loading" };
    renderNews();
    fetch("/api/news", { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        newsCache = data && data.ok && Array.isArray(data.items)
          ? { state: "ok", items: data.items }
          : { state: "soon" };
        renderNews();
      })
      .catch(function () {
        newsCache = { state: "soon" };
        renderNews();
      });
  }

  function loadEcon() {
    econCache = { state: "loading" };
    renderEcon();
    fetch("/api/econ", { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        econCache = data && data.ok
          ? { state: "ok", events: data.events || [], latest: data.latest || [] }
          : { state: "soon" };
        renderEcon();
      })
      .catch(function () {
        econCache = { state: "soon" };
        renderEcon();
      });
  }

  function loadBriefing() {
    briefingCache = { state: "loading" };
    renderBriefing();
    fetch("/api/briefing", { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        briefingCache = data && data.ok && data.briefing
          ? { state: "ok", briefing: data.briefing, sources: data.sources || [] }
          : { state: "soon" };
        renderBriefing();
      })
      .catch(function () {
        briefingCache = { state: "soon" };
        renderBriefing();
      });
  }

  function loadSuggestions(token) {
    if (!token) {
      suggCache = { state: "signin" };
      renderSuggestions();
      return;
    }
    suggCache = { state: "loading" };
    renderSuggestions();
    apiFetch("/api/ai-suggestions", token)
      .then(function (res) {
        if (res.status === 401) {
          suggCache = { state: "signin" };
        } else if (res.data && res.data.ok && Array.isArray(res.data.suggestions)) {
          suggCache = res.data.suggestions.length
            ? { state: "ok", suggestions: res.data.suggestions }
            : { state: "empty" };
        } else {
          suggCache = { state: "soon" };
        }
        renderSuggestions();
      })
      .catch(function () {
        suggCache = { state: "soon" };
        renderSuggestions();
      });
  }

  function loadProgress(token) {
    if (!token) {
      progressCache = { state: "signin" };
      renderProgress();
      return;
    }
    progressCache = { state: "loading" };
    renderProgress();
    apiFetch("/api/learning-progress", token)
      .then(function (res) {
        if (res.status === 401) {
          progressCache = { state: "signin" };
        } else if (res.data && res.data.ok) {
          progressCache = { state: "ok", data: res.data };
        } else {
          // ok:false / no-progress-yet: guidance state, not an error.
          progressCache = { state: "empty" };
        }
        renderProgress();
      })
      .catch(function () {
        progressCache = { state: "soon" };
        renderProgress();
      });
  }

  function loadGoals(token) {
    if (!token) {
      goalsCache = { state: "signin" };
      renderGoals();
      return;
    }
    goalsCache = { state: "loading" };
    renderGoals();
    apiFetch("/api/goals", token)
      .then(function (res) {
        if (res.status === 401) {
          goalsCache = { state: "signin" };
        } else if (res.data && res.data.ok) {
          goalsCache = { state: "ok", tasks: res.data.tasks || [], goals: res.data.goals || [] };
        } else {
          goalsCache = { state: "soon" };
        }
        renderGoals();
      })
      .catch(function () {
        goalsCache = { state: "soon" };
        renderGoals();
      });
  }

  function addGoalTask(title, token, input, button) {
    if (!token || !title) return;
    button.disabled = true;
    fetch("/api/goals", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ title: title, kind: "task" }),
    })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        button.disabled = false;
        if (res.status === 401) {
          goalsCache = { state: "signin" };
          renderGoals();
          return;
        }
        if (res.data && res.data.ok && res.data.task) {
          input.value = "";
          loadGoals(token);
        } else {
          alert(t("goalsAddFailed"));
        }
      })
      .catch(function () {
        button.disabled = false;
        alert(t("goalsAddFailed"));
      });
  }

  function toggleGoalTask(id, done, token, checkbox) {
    if (!token) return;
    checkbox.disabled = true;
    fetch("/api/goals", {
      method: "PATCH",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ id: id, done: done }),
    })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        checkbox.disabled = false;
        if (res.status === 401) {
          goalsCache = { state: "signin" };
          renderGoals();
          return;
        }
        if (res.data && res.data.ok && res.data.task) {
          var task = res.data.task;
          if (goalsCache && goalsCache.tasks) {
            goalsCache.tasks.forEach(function (row) {
              if (row.id === task.id) row.done = task.done;
            });
          }
          renderGoals();
        } else {
          checkbox.checked = !done;
          alert(t("goalsToggleFailed"));
        }
      })
      .catch(function () {
        checkbox.disabled = false;
        checkbox.checked = !done;
        alert(t("goalsToggleFailed"));
      });
  }

  function init() {
    if (!document.getElementById("dashTickers")) return;
    renderAll();
    loadMarkets();
    loadNews();
    loadEcon();
    loadBriefing();
    getAccessToken().then(function (token) {
      loadSuggestions(token);
      loadProgress(token);
      loadGoals(token);

      var form = document.getElementById("dashGoalsForm");
      if (form) {
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var input = document.getElementById("dashGoalsInput");
          var button = form.querySelector("button[type=submit]");
          var title = input ? input.value.trim() : "";
          if (!title) return;
          getAccessToken().then(function (freshToken) {
            addGoalTask(title, freshToken, input, button);
          });
        });
      }
    });

    var goalsBody = document.getElementById("dashGoalsBody");
    if (goalsBody) {
      goalsBody.addEventListener("change", function (e) {
        var box = e.target;
        if (!box || box.type !== "checkbox" || !box.getAttribute("data-task-id")) return;
        getAccessToken().then(function (token) {
          toggleGoalTask(box.getAttribute("data-task-id"), box.checked, token, box);
        });
      });
    }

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
