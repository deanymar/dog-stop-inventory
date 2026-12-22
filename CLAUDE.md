# CLAUDE.md

Order Tracker for The Dog Stop: order logging, lead-time alerts, per-site stock via QR codes, Slack alerts.
Owner: Dean (pricing/data analyst, strong SQL, not a full-time web dev). Explain trade-offs briefly; don't over-engineer.

## Read before changing anything
- `CONTRIBUTING.md`: branching, where each kind of change goes, deploy order, PR rules.
- `CODE_MAP.md`: which file/function owns what, page -> table matrix, data flows, symptom -> cause table. **Check it first.**
- `README.md`: architecture, intended database (section 6), business rules (7), decision log D1-D37 (8). Don't reverse a logged decision without saying so.
- `DESIGN.md`: **read it before ANY visual change** (colors, fonts, spacing, buttons, forms, tables, alerts, layout, charts, on-screen wording). Use `/design`. Its palette is a proposal until Dean approves it; don't change `style.css` colors without that.
- `docs/receipt-ai/PLAN.md`: design and build plan for the AI receipt scanner (scan.html, Slack intake, Claude cost tab). **Read it before any receipt or AI work.** `docs/receipt-ai/PROMPT_LOG.md` holds the live prompt, versions, test runs and supplier hints; update it whenever the prompt, schema, model or hints change.
- `PROMPTS.md`: history of database changes made via the Supabase AI assistant. Many sections say "written, not yet run": **don't assume a table, view or column from those sections exists.**

## Stack (deliberately simple, decision D8)
- Static site: plain HTML/CSS/JS, **no build step, no npm, no framework** for the app. Hosted on GitHub Pages from `main` root.
  - `main` = production. Anything merged is live within ~1-10 minutes.
- Supabase: Postgres + Auth + Row Level Security + Edge Functions (Deno/TypeScript in `supabase/functions/`).
- Libraries come from CDNs (supabase-js via jsDelivr, SheetJS 0.18.5 pinned, qrcodejs). Pin versions; no new CDNs without asking.
- Charts are hand-drawn SVG (D10). Don't add a chart library.

## How the pages work
- One HTML file per tab; `index.html` is the dashboard. Every page: `<main id="app">`, `<div id="msg">`, then scripts in this order:
  supabase-js -> `config.js` -> `app.js` -> page script ending in `start("<page>", <fn>)`.
- `app.js` is shared by every page (top bar, auth, helpers). Its globals (`sb, S, $, H, Q, W, D, ask, msg, bindDel, refresh...`) are used by all pages, so renaming one breaks every page.
- Data helpers: `Q()` = read (returns rows). `W()` = plain write (true/false). `D()` = update/delete that must change a row.
  Inserts without `.select()` go through `W()`, not `Q()` (D13).
- Errors shown to users go through `nice()`: plain English, never raw Postgres text.
- Escape all user/db text with `H()` before putting it into HTML.

## Hard rules
- **Never** `alert()`, `confirm()`, `prompt()`: use `ask()` (on-screen popup) and `msg()` (green/red bar). Tests enforce this.
- **Visual rules:** colors only as `var(--token)` from `:root`, no hard-coded hex or `#fff`; 16px form fields; 44px tap targets on phones; status always shows a word, not just a color; no gradients, glass, emoji icons, ALL-CAPS labels or entrance animations. Full list in `DESIGN.md`.
- **Never** put a secret in any file: no `sb_secret_...`, service-role key, Slack `xoxb-` token, Anthropic key. Only the publishable key in `config.js`. Secrets live in Supabase Edge Function secrets.
- Security lives in **RLS**, not in browser code. Any new table needs RLS on plus policies for `admin`, `purchaser`, `site_staff` (README section 6). Hiding a button is not security.
- Business rules (README 7): lead-time baseline = avg of last 3 arrived orders per **SKU + supplier**; alert at baseline + `alert_grace_days` (2); lead time measured to the **first** delivery; USD only; alert numbers rounded **down**. Usage is never tied to a specific delivery.
- `sitePath()` format (`site.html?s=<site_code>`) is printed on physical QR labels. Changing it breaks labels in the field.

## Database changes
- No schema files in the repo yet (see "Known gap" below). Before writing SQL, ask Dean for the current definition or use the Supabase MCP if connected (read-only).
- Write migrations as plain SQL Dean can review and run. Add them to `supabase/migrations/NNN_description.sql`. Don't add new prompts to PROMPTS.md.
- Stock on hand and dashboard totals are computed in the browser (D11). The app reads only view `v_lead_time_alerts` (plus `v_stock_levels` if created).

## Code style (match the existing files)
- Each file starts with a header comment block: WHAT / WHY / SOURCE, with a phase/date tag like `[P6, Dec 2026]`. Keep doing this for new files and non-obvious changes. The comments are how Dean maintains this; don't strip them.
- Compact JS is the house style; readability > cleverness for anything new.
- Mobile matters: site staff use phones via QR. Check narrow widths (hamburger logic is `fitNav()`, not a media query, D33).

## Verify before saying done
1. `cd tests && npm install && npm test` must end `N / N passed`. Tests use jsdom and a fake Supabase, so they never touch real data.
2. New behaviour gets a check in `tests/qa.js` (follow the existing `ok('description', condition)` pattern).
3. For UI changes, serve locally (`npx serve .` from repo root) and look at it, phone width included.
4. Update `CODE_MAP.md` (sections 2-3, function index) and add a decision row to README section 8 if a decision was made. The `/docs` command does this.

## Git workflow (full process: CONTRIBUTING.md)
- **Every new request starts with triage** (CONTRIBUTING sections 1-3): branch type and name, which layer/files it belongs in, which deploy
  targets it touches (website / database / Edge Function), deploy order, decisions affected. Show that to Dean *before* coding and
  recommend one option. `/feature` does this; `/hotfix` for production breakage.
- Branches: `<type>/<kebab-name>`, types `feature fix db security docs chore hotfix`, short-lived, off the latest `main`.
- Never commit straight to `main` (it's production). Conventional Commit messages. Squash-merge.
- **Every PR body is short** (`.github/pull_request_template.md`): **What**, **Depends on**, **Deploy order**, **Checks**, **Decisions**. One or two lines each, no tick-box lists. Say how to roll back if a database or function changes, and name any destructive statement.
- After a PR is merged, clean up: `/cleanup` (switch to `main`, pull, prune, delete the merged local branch). GitHub deletes the remote branch itself.
- Dean merges and runs database/function deploys. Don't push to or merge into `main` unless he says so.

## Security review (in progress)
- `supabase/SECURITY_REVIEW.md` tracks the review of RLS, grants, SECURITY DEFINER functions, Edge Functions and secrets. Read it before touching policies, functions or auth, and add findings or fixes there.
- Anything committed under `supabase/` must be **structure only**: no secrets, no production rows, no personal data (staff names and usernames count).

## Known gaps (as of Dec 2026)
- Database schema/policies exist only in Supabase, not in git. The goal is `supabase/schema.sql` from `supabase db dump`.
- `send-alerts` Edge Function source is not in the repo (only `manage-users` is).
