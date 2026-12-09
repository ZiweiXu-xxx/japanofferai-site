// VION — Platform navigation (shared component).
//
// Injected on every page by site-lang.js (which all user-facing pages
// already load). One file owns the nav everywhere: desktop left sidebar,
// mobile bottom tab bar, theme toggle, and trilingual labels.
//
// VION dual-home (2026-12-07): the nav is exactly five items — Home,
// Store, Learn, Explore, Me. Store is the multi-category VION catalog (store.html,
// future实体产品 also live here); Learn opens the same-origin VION Academy; Me is me.html, the
// personal home that keeps the original homepage incl. its Global
// Dashboard. Free Sample is not a nav item: it is reached from the
// brand-home Hero and the book page (sample.html). Account lives inside
// Me (its account entry), not as a nav item. Nothing was deleted.

(function () {
  if (window.__japanofferPlatformNavLoaded) return;
  window.__japanofferPlatformNavLoaded = true;

  var LANG_KEY = "japanoffer_lang";
  var THEME_KEY = "japanoffer_theme";
  var ENGLISH_URL = "/learn";

  var NAV_I18N = {
    en: {
      home: "Home", store: "Store", learn: "Learn",
      explore: "Explore", me: "Me",
      menu: "VION", light: "Light mode", dark: "Dark mode",
      tagline: "Designed for what's next.",
    },
    zh: {
      home: "首页", store: "商城", learn: "学习",
      explore: "探索", me: "我",
      menu: "VION", light: "浅色模式", dark: "深色模式",
      tagline: "为下一个时代而设计。",
    },
    ja: {
      home: "ホーム", store: "ストア", learn: "学ぶ",
      explore: "探索", me: "私",
      menu: "VION", light: "ライトモード", dark: "ダークモード",
      tagline: "次の時代のためにデザイン。",
    },
  };

  var VION_MARK =
    '<svg viewBox="0 0 200 150" aria-hidden="true"><defs><linearGradient id="vionNavGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8270EB"/><stop offset="0.55" stop-color="#98A9E9"/><stop offset="1" stop-color="#58E0BD"/></linearGradient></defs><g fill="url(#vionNavGrad)"><path d="M22 12 H56 L100 88 L144 12 H178 L100 134 Z"/><path d="M78 12 H122 L100 50Z"/></g></svg>';

  var ICONS = {
    home: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
    store: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
    learn: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
    explore: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36z"/></svg>',
    me: '<svg class="jo-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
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
    var page = path.replace(/\/+$/,"").split("/").pop() || "index.html";
    page = page.replace(/\.html$/,"");
    if (page === "" || page === "index") return "home";
    if (["store","store.html","book","book.html","sample","sample.html"].indexOf(page)!==-1) return "store";
    if (["learn","academy","classes","claim","activate"].includes(page)) return "learn";
    if (["explore","jobs","jobs-search","report","network","video-studio","workspace","markets","fashion","vault"].includes(page)) return "explore";
    if (["me","account","account-security","login","signup","support"].includes(page)) return "me";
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
      item("home", "/") +
      item("store", "/store") +
      item("learn", ENGLISH_URL) +
      item("explore", "/explore") +
      item("me", "/me") +
      "</nav>" +
      '<div class="jo-sidebar-foot">' +
      '<button class="jo-theme-toggle" type="button"></button>' +
      "</div>";
    document.body.appendChild(sidebar);

    var tabbar = document.createElement("nav");
    tabbar.className = "jo-tabbar";
    tabbar.setAttribute("aria-label", "VION navigation");
    tabbar.innerHTML =
      tab("home", "/") +
      tab("store", "/store") +
      tab("learn", ENGLISH_URL) +
      tab("explore", "/explore") +
      tab("me", "/me");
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
