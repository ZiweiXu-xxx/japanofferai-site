# JapanOffer AI — PROJECT_STATE

> Last updated: 2026-12-07 (VION Phase 1, branch `feature/vion-phase1` — PREVIEW ONLY, not merged, not deployed to production).
> Purpose: one short file so future work doesn't re-learn the whole project.
> Long-term product roadmap lives in `strategy.md` (workspace goal files) —
> saved for reference, NOT executed in one go.

## Current state

- Production: https://www.japanofferai.com (Vercel Hobby).
- Brand: VION (provisional — trademark NOT yet checked). VION Phase 1 is a
  preview-only rebrand on branch `feature/vion-phase1`: new VION homepage
  around the first book (VION ENGLISH 3000 — GENESIS EDITION), six-item
  global nav (Home / English Book / Free Sample / Classroom / Explore VION /
  Account), book + free-sample pages, Global Dashboard moved from the
  homepage to Explore VION. No prices, no sales, no payments in Phase 1;
  the book is a concept (specs to be confirmed), only the digital learning
  system (3,000 sentences) is real. Do NOT merge or deploy until the user
  says so.
- Main: `e0e8ead` (PR #42, career-flow fix, 2026-12-07).
- Positioning: an intelligent growth & lifestyle platform for globally-minded
  young Chinese and overseas Chinese.
- Membership: Free + Pro only. Pro: ¥69/mo or ¥599/yr; $9.99/mo or $89.99/yr.
  One membership covers every live, compliant digital feature; no per-module
  charges. Online payment is NOT connected — no live checkout; Pro buttons
  only create an account (`signup.html`).
- Live now (4): Career (job search + AI match reports), Language (English
  3000), Markets (finance board), Intelligence (news / briefing / econ).
- Concept (1): NEXFORM fashion (GENESIS 001, no sales).
- Coming soon (10): Business, Personal AI, Academy, Network, Wealth,
  Health, Global Mobility, Library, Productivity, Opportunity.
  No launch dates are promised anywhere.

## Architecture

- Frontend: static HTML/CSS/JS, no build step. Design system: `DESIGN_SYSTEM.md`
  + `assets/css/design-tokens.css` / `components.css` / `design-system.css`.
  Gold `#C9A227` is the action colour. Shared CSS/JS changes must bump `?v=`.
- Backend: 6 Vercel Serverless Functions (Hobby limit is 12 per deployment):
  `api/data.js` (dashboard / news / econ / goals / briefing / ai-suggestions /
  learning-progress), `api/billing.js` (checkout / cancel / credits / pricing),
  `api/jobs-router.js` (jobs / search-real-jobs / import-public-jobs),
  `api/analyze.js`, `api/cron-import-jobs.js` (single daily cron, internal
  dispatch), `api/stripe-webhook.js`. New API work adds routes to the existing
  routers — never a new file in `api/`.
- Data/Auth: Supabase project `ojpoegtnksfumvepxdpj` (Auth + tables incl.
  `users`, `reports`, `daily_tasks`, `user_goals`, `daily_briefings`,
  `daily_suggestions`, `learning_progress`). Free tier pauses after ~7 days idle.
- Payments: Stripe TEST MODE ONLY. `config/pricing.js` is the single source
  for the old report products (Single £4.99 / 5-pack £14.99 / Premium
  £19.99/mo, 20 reports/mo); live keys are refused in code. Membership
  prices (¥69/¥599, $9.99/$89.99) are display-only until payment connects.
- Separate projects (NOT migrated, only linked): `english-3000` and
  `finance-board` — standalone Vercel projects.

## Done (short list)

- Real AI match reports; job workspace (saved jobs, applications); live job
  search (Adzuna / Remotive / Greenhouse); six-card Global Dashboard;
  English 3000 v2; finance board (26 items); NEXFORM concept pages; legal
  pages (EN, 2026-11-28); design-system overhaul + luxury homepage
  (PR #35–#38); round-2 homepage brand redesign (PR #39); jobs-search
  redesign (PR #40); membership page, Free/Pro only (this PR).

## Next

- Long-term roadmap: `strategy.md` — saved, not executed in one go.
- Next steps beyond this PR are decided by the user. Stop after this PR.
- Token-saving mode applies: read only task-relevant files, reuse existing
  code/components, verify once, then deploy once.
- Known open items (do not start without the user): Stripe go-live (live
  keys + webhook + guard removal), Supabase Pro ($25/mo) before selling,
  Vercel Pro ($20/mo) before commercial use, `CRON_SECRET` in Vercel,
  report end-to-end test confirmation, logged-in render checks, App Shell
  site-wide rollout, remaining Career pages in the PR #40 visual language.
