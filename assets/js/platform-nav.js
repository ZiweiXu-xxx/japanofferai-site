// VION — Platform navigation (shared component).
//
// Injected on every page by site-lang.js (which all user-facing pages
// already load). One file owns the nav everywhere: desktop left sidebar,
// mobile bottom tab bar, theme toggle, and trilingual labels.
//
// VION Phase 1 (2026-12-07): the nav is exactly six items — Home,
// English Book, Free Sample, Digital Classroom, Explore VION, Account.
// The classroom opens the existing english-3000 standalone site in a new
// tab (no migration). Everything else the platform offers lives on
// Explore VION (explore.html), which also hosts the Global Dashboard
// that used to sit on the homepage. Nothing was deleted: the dashboard
// only moved, and all modules, data and learning records are untouched.

(function () {
  if (window.__japanofferPlatformNavLoaded) return;
  window.__japanofferPlatformNavLoaded = true;

  var LANG_KEY = "japanoffer_lang";
  var THEME_KEY = "japanoffer_theme";
  var ENGLISH_URL =
    "https://english-3000-ziwei-xu-s-projects.vercel.app/";

  var NAV_I18N = {
    en: {
      home: "Home", book: "English Book", sample: "Free Sample",
      classroom: "Classroom", explore: "Explore VION", account: "Account",
      menu: "VION", light: "Light mode", dark: "Dark mode",
      tagline: "Designed for what's next.",
    },
    zh: {
      home: "首页", book: "英语书", sample: "免费试读",
      classroom: "数字课堂", explore: "探索VION", account: "我的账户",
      menu: "VION", light: "浅色模式", dark: "深色模式",
      tagline: "为下一个时代而设计。",
    },
    ja: {
      home: "ホーム", book: "英語の本", sample: "無料試読",
      classroom: "デジタル教室", explore: "VIONを見る", account: "マイアカウント",
      menu: "VION", light: "ライトモード", dark: "ダークモード",
      tagline: "次の時代のためにデザイン。",
    },
  };

  var VION_MARK =
    '<svg viewBox="0 0 200 150" aria-hidden="true"><defs><linearGradient id="vionNavGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8270EB"/><stop offset="0.55" stop-color="#98A9E9"/><stop offset="1" stop-color="#58E0BD"/></linearGradient></defs><g fill="url(#vionNavGrad)"><path d="M22 12 H56 L100 88 L144 12 H178 L100 134 Z"/><path d="M78 12 H122 L100 50Z"/></g></svg>';

  var ICONS = {
    home: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
    book: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
    sample: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    classroom: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/><path d="M10 7.5l5 2.5-5 2.5z"/></svg>',
    explore: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36z"/></svg>',
    account: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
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
    if (page === "book.html") return "book";
    if (page === "sample.html") return "sample";
    if (page === "explore.html") return "explore";
    if (page === "account.html") return "account";
    return "";
  }

  function item(key, href, opts) {
    opts = opts || {};
    var active = activeSection() === key ? " active" : "";
    var external = opts.external
      ? ' target="_blank" rel="noopener"'
      : "";
    return (
      '<a class="jo-nav-item' + active + '" href="' + href + '"' + external + ">" +
      ICONS[key] +
      '<span class="jo-nav-label">' + t(key) + "</span>" +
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
    sidebar.setAttribute("aria-label", "VION navigation");
    sidebar.innerHTML =
      '<a class="jo-sidebar-brand" href="index.html">' +
      '<span class="jo-brand-mark">' + VION_MARK + "</span>" +
      '<span><strong>VION</strong><small>' + t("tagline") + "</small></span>" +
      "</a>" +
      '<nav class="jo-nav-section" aria-label="VION">' +
      '<span class="jo-nav-section-label">' + t("menu") + "</span>" +
      item("home", "index.html") +
      item("book", "book.html") +
      item("sample", "sample.html") +
      item("classroom", ENGLISH_URL, { external: true }) +
      item("explore", "explore.html") +
      item("account", "account.html") +
      "</nav>" +
      '<div class="jo-sidebar-foot">' +
      '<button class="jo-theme-toggle" type="button"></button>' +
      "</div>";
    document.body.appendChild(sidebar);

    var tabbar = document.createElement("nav");
    tabbar.className = "jo-tabbar";
    tabbar.setAttribute("aria-label", "VION navigation");
    tabbar.innerHTML =
      tab("home", "index.html") +
      tab("book", "book.html") +
      tab("sample", "sample.html") +
      tab("classroom", ENGLISH_URL, true) +
      tab("explore", "explore.html") +
      tab("account", "account.html");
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
