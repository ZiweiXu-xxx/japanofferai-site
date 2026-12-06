// JapanOffer AI — Platform navigation (shared component).
//
// Injected on every page by site-lang.js (which all user-facing pages
// already load). One file owns the nav everywhere: desktop left sidebar,
// mobile bottom tab bar (Home | Career | Markets | Learn | AI), theme
// toggle, and trilingual labels.
//
// - Markets links to the finance-board standalone site (live), Learn to
//   the english-3000 site (live). Both open in a new tab, same as the
//   existing English links in the topbar.
// - Intelligence is live: it links to index.html#dashboard. Business is
//   not built yet: it renders as a disabled item with a "Not connected"
//   badge — never as a dead link, never with invented content.
// - Fashion lives in a "Lifestyle" sidebar section (Health and
//   Productivity will join it later). The mobile tab bar stays at five
//   items (Home | Career | Markets | Learn | AI); Fashion is reached
//   from the homepage module card on mobile.
// - The "Fit Check" link (legal-fit.html) lives in the sidebar's More
//   section; the legacy topbar link rows are hidden by platform-nav.css.

(function () {
  if (window.__japanofferPlatformNavLoaded) return;
  window.__japanofferPlatformNavLoaded = true;

  var LANG_KEY = "japanoffer_lang";
  var THEME_KEY = "japanoffer_theme";
  var FINANCE_BOARD_URL =
    "https://finance-board-ziwei-xu-s-projects.vercel.app/";
  var ENGLISH_URL =
    "https://english-3000-ziwei-xu-s-projects.vercel.app/";

  var NAV_I18N = {
    en: {
      home: "Home", career: "Career", markets: "Markets", learn: "Learn",
      ai: "AI", modules: "Modules", more: "More", network: "Network",
      intelligence: "Intelligence", business: "Business",
      pricing: "Pricing", feedback: "Feedback", fitcheck: "Fit Check",
      soon: "Not connected", light: "Light mode", dark: "Dark mode",
      fashion: "Fashion", lifestyle: "Lifestyle",
    },
    zh: {
      home: "首页", career: "求职", markets: "市场", learn: "学习",
      ai: "AI", modules: "模块", more: "更多", network: "网络",
      intelligence: "情报", business: "创业",
      pricing: "价格", feedback: "反馈", fitcheck: "适配检查",
      soon: "暂未接入", light: "浅色模式", dark: "深色模式",
      fashion: "时尚", lifestyle: "生活方式",
    },
    ja: {
      home: "ホーム", career: "キャリア", markets: "マーケット", learn: "学習",
      ai: "AI", modules: "モジュール", more: "その他", network: "ネットワーク",
      intelligence: "インテリジェンス", business: "ビジネス",
      pricing: "料金", feedback: "フィードバック", fitcheck: "適性チェック",
      soon: "未接続", light: "ライトモード", dark: "ダークモード",
      fashion: "ファッション", lifestyle: "ライフスタイル",
    },
  };

  var ICONS = {
    home: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
    career: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/></svg>',
    markets: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20v-6"/><path d="M11 20V6"/><path d="M17 20v-9"/><path d="M3 20h18"/></svg>',
    learn: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
    ai: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/></svg>',
    network: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    intelligence: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    business: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 6l-9.5 9.5-5-5L1 18"/><path d="M17 6h6v6"/></svg>',
    pricing: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><path d="M7 7h.01"/></svg>',
    feedback: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    fitcheck: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>',
    fashion: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>',
    sun: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    moon: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  };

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
    var pack = NAV_I18N[getLang()] || NAV_I18N.en;
    return pack[key] || NAV_I18N.en[key] || key;
  }

  function getTheme() {
    try {
      var stored = localStorage.getItem(THEME_KEY);
      if (stored === "light" || stored === "dark") return stored;
    } catch (e) {}
    return "dark";
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {}
    syncThemeButtons();
  }

  function syncThemeButtons() {
    var theme = getTheme();
    var next = theme === "dark" ? "light" : "dark";
    document.querySelectorAll(".jo-theme-toggle").forEach(function (btn) {
      btn.setAttribute("data-theme-target", next);
      btn.innerHTML =
        (next === "light" ? ICONS.sun : ICONS.moon) +
        '<span class="jo-theme-label">' +
        t(next) +
        "</span>";
    });
  }

  function activeSection() {
    var path = (window.location.pathname || "/").toLowerCase();
    var page = path.split("/").pop() || "index.html";
    if (page === "" || page === "index.html") return "home";
    if (
      page === "jobs.html" ||
      page === "jobs-search.html" ||
      page === "search.html" ||
      page === "applications.html"
    )
      return "career";
    if (page === "report.html" || page === "match.html") return "ai";
    if (
      page === "network.html" ||
      page === "talent.html" ||
      page === "companies.html" ||
      page === "employers.html"
    )
      return "network";
    if (page === "pricing.html") return "pricing";
    if (page === "feedback.html") return "feedback";
    if (page === "legal-fit.html") return "fitcheck";
    if (page === "fashion.html" || page === "fashion-genesis.html")
      return "fashion";
    return "";
  }

  function item(key, href, opts) {
    opts = opts || {};
    var active = activeSection() === key ? " active" : "";
    var external = opts.external
      ? ' target="_blank" rel="noopener"'
      : "";
    var badge = opts.soon
      ? '<span class="jo-nav-badge">' + t("soon") + "</span>"
      : "";
    if (opts.soon) {
      return (
        '<span class="jo-nav-item jo-nav-soon' + active + '">' +
        ICONS[key] +
        '<span class="jo-nav-label">' + t(key) + "</span>" +
        badge +
        "</span>"
      );
    }
    return (
      '<a class="jo-nav-item' + active + '" href="' + href + '"' + external + ">" +
      ICONS[key] +
      '<span class="jo-nav-label">' + t(key) + "</span>" +
      badge +
      "</a>"
    );
  }

  function tab(key, href, external) {
    var active = activeSection() === key ? " active" : "";
    var ext = external ? ' target="_blank" rel="noopener"' : "";
    return (
      '<a href="' + href + '" class="' + active.trim() + '"' + ext + ">" +
      ICONS[key] +
      "<span>" + t(key) + "</span></a>"
    );
  }

  function build() {
    if (document.querySelector(".jo-sidebar")) return;

    var sidebar = document.createElement("aside");
    sidebar.className = "jo-sidebar";
    sidebar.setAttribute("aria-label", "Platform navigation");
    sidebar.innerHTML =
      '<a class="jo-sidebar-brand" href="index.html">' +
      '<span class="jo-brand-mark">J</span>' +
      '<span><strong>JapanOffer AI</strong><small>Learn. Earn. Evolve.</small></span>' +
      "</a>" +
      '<nav class="jo-nav-section" aria-label="Modules">' +
      '<span class="jo-nav-section-label">' + t("modules") + "</span>" +
      item("home", "index.html") +
      item("career", "jobs-search.html") +
      item("markets", FINANCE_BOARD_URL, { external: true }) +
      item("learn", ENGLISH_URL, { external: true }) +
      item("ai", "report.html") +
      "</nav>" +
      '<nav class="jo-nav-section" aria-label="Lifestyle">' +
      '<span class="jo-nav-section-label">' + t("lifestyle") + "</span>" +
      item("fashion", "fashion.html") +
      "</nav>" +
      '<nav class="jo-nav-section" aria-label="More">' +
      '<span class="jo-nav-section-label">' + t("more") + "</span>" +
      item("network", "network.html") +
      item("intelligence", "index.html#dashboard") +
      item("business", "", { soon: true }) +
      item("fitcheck", "legal-fit.html") +
      item("pricing", "pricing.html") +
      item("feedback", "feedback.html") +
      "</nav>" +
      '<div class="jo-sidebar-foot">' +
      '<button class="jo-theme-toggle" type="button"></button>' +
      "</div>";
    document.body.appendChild(sidebar);

    var tabbar = document.createElement("nav");
    tabbar.className = "jo-tabbar";
    tabbar.setAttribute("aria-label", "Platform navigation");
    tabbar.innerHTML =
      tab("home", "index.html") +
      tab("career", "jobs-search.html") +
      tab("markets", FINANCE_BOARD_URL, true) +
      tab("learn", ENGLISH_URL, true) +
      tab("ai", "report.html");
    document.body.appendChild(tabbar);

    // Legacy topbar link rows are hidden by CSS; a .nav left with no
    // links and no language select inside is an empty strip — hide it.
    document.querySelectorAll(".topbar .nav").forEach(function (nav) {
      if (!nav.querySelector("select")) nav.classList.add("jo-nav-empty");
    });

    wireThemeButtons();
    syncThemeButtons();
  }

  function wireThemeButtons() {
    document.querySelectorAll(".jo-theme-toggle").forEach(function (btn) {
      if (btn.__joWired) return;
      btn.__joWired = true;
      btn.addEventListener("click", function () {
        applyTheme(getTheme() === "dark" ? "light" : "dark");
      });
    });
  }

  function relabel() {
    // Rebuild labels after a language switch (any page's own applyLang
    // may have run without dispatching an event).
    var sidebar = document.querySelector(".jo-sidebar");
    if (sidebar) {
      sidebar.remove();
      var tabbar = document.querySelector(".jo-tabbar");
      if (tabbar) tabbar.remove();
      build();
    }
  }

  function init() {
    // Apply the stored theme before first paint where possible.
    document.documentElement.setAttribute("data-theme", getTheme());
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", build);
    } else {
      build();
    }

    window.addEventListener("japanoffer:languagechange", function () {
      setTimeout(relabel, 60);
    });
    document.addEventListener(
      "change",
      function (e) {
        if (e.target && e.target.classList && e.target.classList.contains("lang-select")) {
          setTimeout(relabel, 60);
        }
      },
      true
    );
    // Pages whose own applyLang sets <html lang> directly.
    if ("MutationObserver" in window) {
      var lastLang = document.documentElement.lang;
      new MutationObserver(function () {
        if (document.documentElement.lang !== lastLang) {
          lastLang = document.documentElement.lang;
          setTimeout(relabel, 60);
        }
      }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    }
  }

  init();
})();
