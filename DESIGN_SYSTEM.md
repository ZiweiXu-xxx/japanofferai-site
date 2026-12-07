# JapanOffer AI — Global Design System

> **Permanent spec (brief §20).** One platform, one identity, one design
> language. Every new page, button or module must follow this document;
> nothing ships without passing the §18 checklist below.
> Owner: design-system foundation, 2026-12-06 (PR: Design System foundation).
> Status: **foundation only** — tokens + component library + App Shell CSS
> exist; page-by-page migration is stage 3. The homepage (`index.html`) is
> the wired demo.

## 0. Design Philosophy

DESIGN PHILOSOPHY
Less, but better.
更少，但更好。
Luxury through restraint.
高级感源于克制。
Complexity within. Simplicity outside.
内部功能复杂，外部体验极简。
Every detail matters.
每一个细节都重要。

## 1. Philosophy — LUXURY FUTURISM

**Precision × Intelligence × Luxury × Minimalism.**

The site must feel like Apple × CHANEL × Porsche × Palantir: precise,
quiet, expensive. Luxury comes from proportion, whitespace, type, material
and detail — never from decoration. Rules that follow from this:

- VION direction (2026-12-07, PR #43 rectification — supersedes the
  gold rule on VION pages): black / white / titanium / lunar-silver
  neutrals lead. No gold accent, no blue action colour: primary
  actions are obsidian / polar-white pills, the topbar Sign up pill
  is polar white with obsidian text, and the VION gradient
  (`#8270EB → #98A9E9 → #58E0BD`) is brand identification only — the
  logo mark, never a page wash, button or large text. Do not add new
  gold or blue CTAs. The original homepage (`me.html`) keeps its
  earlier look; its gold tokens are unchanged.
- No large cheap purple-blue gradients, no rainbow buttons, no neon, no
  gratuitous glassmorphism, no glowing borders. The homepage hero is a
  flat Obsidian brand block (no gradient).
- Red/green exist only where a number or a state *means* up/down.
- Never put everything in a rounded card. Use open layouts, editorial
  rules and whitespace where a card adds nothing.
- Never fake data. Unconnected features say so, in the same visual
  language as live ones — muted, clearly labelled, never clickable.

## 2. Tokens — `assets/css/design-tokens.css`

The single source of truth. Raw hex lives **only** here. Every other
stylesheet consumes `var(--ds-*)` and must not re-declare a raw value for
the same role.

| Group | Tokens |
|---|---|
| Brand (never flip) | `--ds-obsidian #101113`, `--ds-carbon #08090A`, `--ds-graphite #232529`, `--ds-titanium #42464B`, `--ds-lunar #A5A9AF`, `--ds-glacier #F0F1F3`, `--ds-pure-white #FFFFFF`, `--ds-deep-space #19283B` — plus legacy `--ds-navy #0A1F44`, `--ds-blue #3B74E8`, `--ds-gold #C9A227`, owned by `design-system.css` (same values, not redefined in tokens) |
| Semantic (flip per theme) | `--ds-bg`, `--ds-surface`, `--ds-surface-2`, `--ds-surface-dim` (muted: Coming Soon / static cards), `--ds-surface-overlay`, `--ds-ink`, `--ds-body`, `--ds-muted`, `--ds-faint`, `--ds-line`, `--ds-line-strong` |
| Action / accent | `--ds-action`, `--ds-action-ink`, `--ds-action-soft`, `--ds-accent`, `--ds-accent-ink`, `--ds-accent-soft` |
| Meaning only | `--ds-up`, `--ds-down`, `--ds-warn`, `--ds-danger`, `--ds-success` (+ `-ink` text variants) |
| Focus | `--ds-focus` — keyboard focus ring, never removed |

**Themes.** Dark is default. `html[data-theme="light"]` flips the semantic
set; brand constants never flip. The toggle is `assets/js/platform-nav.js`
(`data-theme` on `<html>`, persisted in localStorage). Light values are
kept identical to `platform-nav.css` on purpose — change one, change both.
Designed dark blocks (hero, black-section, topbar, sidebar) stay navy in
both themes by design.

**Anchors.** `design-tokens.css` sets a global
`scroll-padding-top: calc(var(--ds-topbar-h, 72px) + 16px)` plus
`scroll-margin-top` on every `section[id]`, so in-page anchors land below
the sticky topbar. This fixed the #27 leftover (Intelligence → `#dashboard`
used to hide the dashboard title under the topbar). No per-page hacks.

## 3. Typography

Stacks (system fonts only; **no webfont is imported** — except on the
homepage, where PR #35 loads Inter + Noto Sans SC/JP from Google Fonts
(OFL, `display=swap`, via `index.html` `<head>`). Inter / Manrope /
Geist are used only when installed or legally loaded by the page):

- Sans: `Inter, Manrope, Geist, ui-sans-serif, system-ui, -apple-system,
  "Segoe UI", Roboto, "Helvetica Neue", Arial, "PingFang SC",
  "Hiragino Sans GB", "Noto Sans SC", "Noto Sans JP", "Yu Gothic",
  "Microsoft YaHei", sans-serif` — token `--ds-font-sans`.
- Display serif (editorial / NEXFORM only, strictly limited):
  `--ds-font-display` (Didot / Playfair Display / Georgia).
- Mono (finance figures, codes, IDs): `--ds-font-mono`; financial numbers
  also get `font-variant-numeric: tabular-nums` via `.ds-num`.

Scale: display `clamp(40px, 6vw, 64px)` · H1 `clamp(32px, 4.4vw, 44px)` ·
H2 `clamp(26px, 3.4vw, 34px)` · H3 `20px` · H4 `17px` · body `15px` ·
small `13px` · caption `12px`. Line heights: tight `1.12`, heading `1.25`,
body `1.65`. Letter-spacing: headings `-0.04em`, kickers `+0.12em`
uppercase. Rules: one size step per level, no gratuitous bold, no more
than ~4 sizes on one page, CJK/JA text must not break layout on switch
(all three locales are checked in the i18n pass).

## 4. Colour

Dark: Obsidian page `#101113`, surfaces `#101113 / #08090A` (Carbon),
ink `#EAF0FB`, muted `#93A5C4`, gold text `#E9CE7A` (on Obsidian).
Light: page `#F3F5FA`, surface `#FFFFFF`, ink `#12233F`, muted `#4C5D76`,
gold text `#83651A` (5.47:1 on white). All body text ≥ 4.5:1 in both
themes. Up `#34D399` / `#047857`, down `#F87171` / `#B91C1C`
(dark / light). Never use up/down colours decoratively.
(Navy survives only as legacy values: `--ds-bg #060F22`,
`--ds-surface #0C2148` and `--ds-surface-2 #10295A` in
`design-tokens.css` still carry the pre-Obsidian numbers as the
fallback for unmigrated pages, and `--ds-navy #0A1F44` is a legacy
brand constant. New surfaces use Obsidian, never navy.)

## 5. Spacing & grid

4px base, 8px grid: `--space-1: 4px` … `--space-20: 80px`
(4/8/12/16/20/24/32/40/48/64/80). Page gutters `32px` desktop,
`24px` ≤ 430px. Content column `--ds-content-max: 1200px`
(`--ds-content-max-wide: 1240px` for the homepage shell). Section rhythm:
`48–84px` vertical. Card padding `24px`, card gap `16px`.

Breakpoints: **375 / 390 / 430 / 768 / 1024 / 1440 / 1920**. Desktop
≥ 1024px gets the fixed left sidebar (248px); mobile ≤ 1023px gets the
bottom tab bar (Home | Career | Markets | Learn | AI) — both owned by
`platform-nav.css`. No horizontal overflow at any size; buttons stay
≥ 40px tall on mobile (44px target for icon buttons).

## 6. Components — `assets/css/components.css`

Additive library on top of the bases already in `design-system.css`
(`.btn` / `.ds-btn`, `.ds-card`, `.ds-badge`, base form controls — not
re-declared here). All classes are `.ds-*`; all states are specified.

| Component | Classes | Notes |
|---|---|---|
| Buttons (7) | `.ds-btn-primary`, `-secondary` (in design-system.css), `.ds-btn-outline`, `.ds-btn-ghost` (ibid.), `.ds-btn-icon`, `.ds-btn-text`, `.ds-btn-destructive` | 50px / 15px / 800, pill; hover lift −2px; `:focus-visible` 3px ring; `:disabled` 0.55 opacity; `.is-loading` spinner, same size |
| Cards | `.ds-card` base + `.ds-card--finance`, `--news`, `--job`, `--product`, `--course`, `--ai`, `--profile`; slots `.ds-card-head`, `-kicker`, `-meta`, `-foot` | Finance value 28px mono tabular; static cards use `.ds-card--static` (muted surface, dashed border, no shadow, no lift, cursor default) |
| Tables | `.ds-table-wrap` + `.ds-table` | Header 12px uppercase; numeric columns right-aligned `.ds-num`; row hover `action-soft`; horizontal scroll wrapper on mobile |
| Search / inputs / select | `.ds-search`, `.ds-input`, `.ds-select` | 48px, 14px radius; focus = action border + 3px soft ring; error = danger border + `.ds-field-error`; hint `.ds-field-hint` |
| Tags | `.ds-tag` + `--accent / --action / --success / --danger` | Pill, 12px/800 |
| Modal | `.ds-modal` (`<dialog>` `[open]` or `.is-open`) | 560px max, backdrop `rgba(4,6,12,.6)`; JS owns open/close + focus return |
| Toast | `.ds-toast-region` + `.ds-toast` (+ `--success / --error`) | Bottom-centre, safe-area aware |
| Tooltip | `[data-tooltip]` | CSS-only, text only |
| Pagination | `.ds-pagination` | 40px targets, `aria-current="page"` |
| Filters | `.ds-filter` | Pill chips, `aria-pressed` |
| Progress | `.ds-progress` (+ `--gold`) | 8px track |
| Skeleton | `.ds-skeleton` | Shimmer, disabled under reduced motion |
| Empty / error | `.ds-empty`, `.ds-error` | Dashed muted empty; danger-tinted error, `[hidden]` respected |

**Numbers:** every price / figure uses `.ds-num` (mono + tabular-nums).

**Icons:** inline SVG only, `currentColor`, stroke `1.75`, sizes
16 / 19 / 24px (`.ds-icon--sm`, `.ds-icon`, `.ds-icon--lg`). Never emoji
as a functional icon. One icon language per page; do not mix libraries.

## 7. App Shell — brief §4

Every page shares one frame; only the information layout varies.

```
<body class="ds-app">                       shell root
  <header class="topbar">…</header>          existing topbar (unchanged)
  <main class="ds-page">                      content column (1200px)
    <nav class="ds-breadcrumb" aria-label="Breadcrumb">…
    <div class="ds-page-head">
      <h1 class="ds-page-title">…</h1>
      <p class="ds-page-lede">…</p>
    </div>
    …page content…
  </main>
  <footer class="ds-footer">…</footer>       existing footer (unchanged)
```

- Topbar: sticky, solid navy, 72px, `z-index: 100`. Sidebar: fixed left,
  248px, ≥ 1024px (`platform-nav.css`, JS-injected). Tab bar: fixed
  bottom, 60px + safe-area, ≤ 1023px.
- Page head: title + lede, max-width 860px, `48px` top / `80px` bottom
  page padding (mobile `40px / 64px`).
- Breadcrumb: `Home / Section / Page`, current page `aria-current="page"`.
- Back link: `.ds-back-link` (← label) above the head where relevant.
- Page transition: opt-in `.ds-page-enter` on `<main>` — one 250ms
  fade/slide, never whole-document.
- **Stage 2 scope:** the shell exists as CSS + classes; only
  `index.html` is wired (see §9). Stage 3 migrates pages one by one;
  no page is restyled by drive-by edits.

## 8. Motion — brief §11

`150ms` fast, `200ms` base, `250ms` slow; `cubic-bezier(0.2, 0, 0, 1)`.
Hover lift −2px, card lift −5px max (homepage modules). No bounce, no
spin (except the loading spinner), no particles, no parallax. Theme
switch animates colour only. `prefers-reduced-motion: reduce` kills all
animation/transition durations (enforced in both token and base sheets).

## 9. Adoption — how a page joins the system

One line in `<head>`, **before** `design-system.css`:

```html
<link rel="stylesheet" href="assets/css/design-tokens.css?v=1" />
<link rel="stylesheet" href="assets/css/components.css?v=1" />
<link rel="stylesheet" href="assets/css/design-system.css?v=4" />
```

Then use the shared classes (`ds-btn-*`, `ds-card*`, `ds-input`,
`ds-table`, `ds-page` …) instead of inventing local ones, and delete the
page's duplicate token definitions as it migrates. New pages must start
from the shell in §7. `index.html` is the demo: it loads both sheets and
its Modules section now consumes `--ds-surface-dim` and the grid-tail
rules (see §10).

## 10. What this PR changes (foundation, 2026-12-06)

- `DESIGN_SYSTEM.md` (new, repo root) — this document.
- `assets/css/design-tokens.css` (new) — canonical tokens, dual theme,
  spacing/radius/shadow/motion scales, global `scroll-padding-top`.
- `assets/css/components.css` (new) — buttons 7, card variants, table,
  search/input/select, tags, modal, toast, tooltip, pagination, filters,
  progress, skeleton, empty/error, icons, App Shell classes.
- `index.html` (demo wiring only) — loads the two new sheets; body gets
  `class="ds-app"`; Modules CSS block fixed for the three #27 leftovers:
  1. **Anchor occlusion** — fixed globally by the tokens sheet's
     `scroll-padding-top` / `scroll-margin-top` (Intelligence → `#dashboard`
     no longer hides the dashboard title under the sticky topbar).
  2. **Grid whitespace** — desktop-only tail rules: a last-row card that
     is 2nd in its row spans 2 columns (Finance, Network groups), one
     that is 1st spans 3 (Opportunity in Career & Business); grids also
     use `align-items: start` so short cards stop stretching to leave
     blank bottoms. No module content, order or link changed. The single
     AI card keeps its deliberate 2-column feature width.
  3. **Coming Soon dimming** — `.module-card--static` now uses the muted
     `--ds-surface-dim` surface, a dashed border and no shadow/lift, so
     static cards read as display-only at a glance; badges keep full
     strength so the status stays legible.
- Nothing else: no `api/`, no `vercel.json`, no database, no business JS,
  no copy changes, no i18n keys added or removed, no font imports.

## 11. Governance

1. New pages reuse components; a new visual pattern needs a token or a
   component here first — never a one-off inline style.
2. No new raw hex outside `design-tokens.css`. No new font import
   without a licence check.
3. No fake data, no dead links, no "demo" replacement for a working
   feature — ever.
4. Deep pages count: a page reachable in 3 clicks is in scope for stage 3.
5. Every stage lands behind a branch + PR, with a live-browser render
   check before merge (code review alone is not acceptance — see the
   2026-11-28 dark-theme incident).
6. This file is the spec of record. If code and this file disagree, the
   file wins until it is amended in a PR.

## 12. Acceptance — brief §18 (per page, stage 3)

1. Uses the unified App Shell? 2. Unified type system? 3. Unified colour
   system? 4. Unified button components? 5. Unified spacing system?
6. Unified icon language? 7. Unified navigation? 8. Correct visual
   hierarchy? 9. Mobile OK (375/390/430/768)? 10. Dark + light readable?
11. No layout misalignment? 12. No discordant visual element?
13. Every button works? 14. Pages reached from buttons stay consistent?
15. Top-tier international-brand standard? Pages needing login, special
   permission or specific data are recorded as **not verified**, never
   claimed as done.
