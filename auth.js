// JapanOffer AI authentication logic using Supabase Auth.
// Works on static HTML pages hosted on Vercel/GitHub.
// Requires auth-config.js to contain your Supabase Project URL and anon public key.

(function () {
  const configReady =
    window.JAPANOFFER_SUPABASE_URL &&
    window.JAPANOFFER_SUPABASE_ANON_KEY &&
    !window.JAPANOFFER_SUPABASE_URL.includes("PASTE_") &&
    !window.JAPANOFFER_SUPABASE_ANON_KEY.includes("PASTE_");

  let client = null;

  function escapeText(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]); }
  function showMessage(text, type = "info") {
    const box = document.querySelector("[data-auth-message]");
    if (!box) return;
    box.textContent = text;
    box.className = "auth-message " + type;
  }

  function getRedirectUrl(path = "account.html") {
    const base = window.location.origin + window.location.pathname.replace(/[^/]*$/, "");
    return base + path;
  }

  if (configReady && window.supabase) {
    client = window.supabase.createClient(
      window.JAPANOFFER_SUPABASE_URL,
      window.JAPANOFFER_SUPABASE_ANON_KEY
    );
    window.japanOfferAuth = client;
  } else {
    window.japanOfferAuth = null;
  }

  function navCopy() {
    const lang=localStorage.getItem("japanoffer_lang")||"en";
    return lang==="zh"?["登录","注册","我的账户","退出登录"]:lang==="ja"?["ログイン","登録","アカウント","ログアウト"]:["Sign in","Sign up","Account","Log out"];
  }
  function signedOutNav() {
    const t=navCopy();
    return '<a class="signin-link" href="login.html">'+t[0]+'</a><a class="nav-cta" href="signup.html">'+t[1]+'</a>';
  }
  async function updateNav() {
    const authLinks = document.querySelectorAll(".auth-links");
    if (!authLinks.length) return;

    if (!client) {
      authLinks.forEach((el) => {
        el.innerHTML = signedOutNav();
      });
      return;
    }

    const { data } = await client.auth.getUser();
    const user = data && data.user;

    authLinks.forEach((el) => {
      if (user) {
        const t=navCopy();
        el.innerHTML = '<a class="signin-link" href="account.html">' + t[2] + '</a><button class="nav-cta button-reset" data-logout>'+t[3]+'</button>';
      } else {
        el.innerHTML = signedOutNav();
      }
    });

    document.querySelectorAll("[data-logout]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await client.auth.signOut();
        window.location.href = "index.html";
      });
    });
  }

  async function handleSignup(event) {
    event.preventDefault();
    if (!client) {
      showMessage("Auth is not connected yet. Please add your Supabase URL and anon key in auth-config.js.", "error");
      return;
    }

    const form = event.currentTarget;
    const email = form.email.value.trim();
    const password = form.password.value;
    const fullName = form.fullName?.value.trim() || "";
    const role = form.role?.value || "job_seeker";

    const rawTarget=new URLSearchParams(location.search).get("redirect");let target=null;try{if(rawTarget){const u=new URL(rawTarget,location.origin);if(u.origin===location.origin&&!/\/signup(?:\.html)?$/.test(u.pathname)){target=u.pathname+u.search+u.hash;localStorage.setItem("japanoffer_after_login",target)}}}catch{}showMessage("正在创建账户…", "info");

    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: getRedirectUrl("account.html"),
        data: {
          full_name: fullName,
          user_type: role
        }
      }
    });

    if (error) {
      showMessage(error.message, "error");
      return;
    }

    if(data?.session){location.assign(target || "/me");return}showMessage("账户已创建。请查收确认邮件，完成邮箱验证后返回 VION 登录，再领取课程。", "success");
  }

  async function handleLogin(event) {
    event.preventDefault();
    if (!client) {
      showMessage("Auth is not connected yet. Please add your Supabase URL and anon key in auth-config.js.", "error");
      return;
    }

    const form = event.currentTarget;
    const email = form.email.value.trim();
    const password = form.password.value;

    showMessage("Signing in...", "info");

    const { error } = await client.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      showMessage(error.message, "error");
      return;
    }

    window.location.href = "/me";
  }

  async function handleReset(event) {
    event.preventDefault();
    if (!client) {
      showMessage("Auth is not connected yet. Please add your Supabase URL and anon key in auth-config.js.", "error");
      return;
    }

    const email = event.currentTarget.email.value.trim();
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: "https://www.japanofferai.com/reset-password"
    });

    if (error) {
      showMessage(error.message, "error");
      return;
    }

    showMessage("Password reset email sent.", "success");
  }

  async function renderAccount() {
    const accountBox = document.querySelector("[data-account-box]");
    if (!accountBox) return;

    if (!client) {
      accountBox.innerHTML = `
        <div class="auth-message error">Auth is not connected yet. Add your Supabase URL and anon key in auth-config.js.</div>
        <a class="btn primary" href="signup.html">Go to sign up</a>
      `;
      return;
    }

    const { data } = await client.auth.getUser();
    const user = data && data.user;

    if (!user) {
      accountBox.innerHTML = `
        <p class="auth-message info">You are not signed in yet.</p>
        <div class="hero-actions">
          <a class="btn primary" href="login.html">Sign in</a>
          <a class="btn secondary" href="signup.html">Create account</a>
        </div>
      `;
      return;
    }

    const meta = user.user_metadata || {};
    accountBox.innerHTML = `
      <div class="account-card">
        <span class="account-avatar">${escapeText((user.email || "U").slice(0, 1).toUpperCase())}</span>
        <div>
          <h2>${escapeText(meta.full_name || "VION member")}</h2>
          <p>${escapeText(user.email || "")}</p>
          <p>Account type: ${escapeText(meta.user_type || "Personal account")}</p>
        </div>
      </div>

      <div class="hero-actions"><a class="btn secondary" href="/account-security">Account security / 修改密码</a></div><div class="page-grid account-actions-grid">
        <article class="page-card featured">
          <span class="kicker">VION ACADEMY</span>
          <h2>Start learning English</h2>
          <p>Free sample, video lessons and course access.</p>
          <a class="btn primary" href="/learn">Start learning</a>
        </article>

        <article class="page-card">
          <span class="kicker">Jobs</span>
          <h2>Search matched roles</h2>
          <p>Use public job feeds and JapanOffer AI match score to compare roles.</p>
          <a class="btn secondary" href="jobs.html">Open jobs</a>
        </article>

        <article class="page-card">
          <span class="kicker">Employer</span>
          <h2>Course access and support</h2>
          <p>Claim a purchased course or get help with your account.</p>
          <a class="btn secondary" href="/support">Customer support</a>
        </article>
      </div>
    `;
  }

  window.addEventListener("japanoffer:languagechange", updateNav);
  document.addEventListener("DOMContentLoaded", () => {
    updateNav();
    renderAccount();

    const signupForm = document.querySelector("[data-signup-form]");
    if (signupForm) signupForm.addEventListener("submit", handleSignup);

    const loginForm = document.querySelector("[data-login-form]");
    if (loginForm) loginForm.addEventListener("submit", handleLogin);

    const resetForm = document.querySelector("[data-reset-form]");
    if (resetForm) resetForm.addEventListener("submit", handleReset);
  });
})();
