// VION waitlist — homepage email capture (GENESIS EDITION launch notice).
//
// Wires the #vionWaitlistForm on index.html to POST /api/waitlist.
// Three states, all trilingual (zh / en / ja):
//   success — new subscription saved
//   already — this email is already on the list
//   invalid / error — bad email format, or the save failed
// After success / already the form stays disabled (submitted state);
// after invalid / error it re-enables so the visitor can retry.
//
// Language: read from window.JOLang when present (site-lang.js), else the
// same localStorage key; re-renders the current status on
// japanoffer:languagechange so a switch mid-state stays correct.
// Note: the page's own inline dicts fall back to English for ja; this file
// carries real Japanese strings for the three status messages.

(function () {
  var STRINGS = {
    zh: {
      sending: "正在提交…",
      invalid: "请输入正确的邮箱地址。",
      success: "已加入等候名单，发布时会发到这个邮箱。",
      already: "这个邮箱已经在等候名单里了，发布时会通知你。",
      error: "暂时没能保存，请稍后再试。"
    },
    en: {
      sending: "Submitting…",
      invalid: "Please enter a valid email address.",
      success: "You're on the list — we'll email you when it launches.",
      already: "This email is already on the list — we'll notify you at launch.",
      error: "Couldn't save it just now. Please try again later."
    },
    ja: {
      sending: "送信中…",
      invalid: "正しいメールアドレスを入力してください。",
      success: "リストに登録しました。発売時にこのメールアドレスへお知らせします。",
      already: "このメールアドレスは既に登録済みです。発売時にお知らせします。",
      error: "保存できませんでした。しばらくしてからもう一度お試しください。"
    }
  };

  function lang() {
    try {
      if (window.JOLang) return window.JOLang.get();
      var stored = localStorage.getItem("japanoffer_lang");
      if (stored === "zh" || stored === "en" || stored === "ja") return stored;
    } catch (e) {}
    return "en";
  }

  function init() {
    var form = document.getElementById("vionWaitlistForm");
    var input = document.getElementById("vionWaitlistEmail");
    var status = document.getElementById("vionWaitlistStatus");
    if (!form || !input || !status) return;

    var lastKey = null; // last shown status key, for language re-render

    function show(key, ok) {
      lastKey = key;
      var t = STRINGS[lang()] || STRINGS.en;
      status.textContent = t[key] || t.error;
      status.classList.toggle("is-ok", !!ok);
      status.classList.toggle("is-err", !ok);
      status.hidden = false;
    }

    function setBusy(busy) {
      input.disabled = busy;
      form.querySelector("button").disabled = busy;
    }

    window.addEventListener("japanoffer:languagechange", function () {
      if (lastKey) show(lastKey, status.classList.contains("is-ok"));
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = (input.value || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
        show("invalid", false);
        input.focus();
        return;
      }
      setBusy(true);
      show("sending", true);
      fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, source: "index" })
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            return { status: res.status, data: data };
          });
        })
        .then(function (out) {
          if (out.status === 200 && out.data && out.data.ok) {
            show(out.data.already ? "already" : "success", true);
            // Submitted state: keep the form disabled, do not re-enable.
          } else if (out.status === 400) {
            setBusy(false);
            show("invalid", false);
            input.focus();
          } else {
            setBusy(false);
            show("error", false);
          }
        })
        .catch(function () {
          setBusy(false);
          show("error", false);
        });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
