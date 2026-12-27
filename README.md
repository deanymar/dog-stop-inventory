# Order Tracker (The Dog Stop inventory) - README

Everything you need to understand, rebuild or hand this project to a software engineer.
Companion files: **CODE_MAP.md** (where every piece of logic lives and what to check when something breaks), **PROMPTS.md** (the original request and every prompt given to the Supabase AI, word for word; frozen as of Dec 11 2026) and **CLAUDE.md** (the brief Claude Code reads at the start of every session) and **CONTRIBUTING.md** (branching, where each kind of change goes, deploy order, pull requests).

> **Since Dec 11 2026 (P6)** the project is developed with **Claude Code** in VS Code on a local git clone: work on a branch, run the tests, open a pull request, merge to `main` (= live). Database changes are SQL files in `supabase/migrations/`, not new PROMPTS.md sections. See sections 9 and 10.

> **How dates are given.** The whole project was built in one conversation with Claude between roughly **Nov 16 and Nov 20, 2026**. Exact timestamps were not recorded, so decisions are tagged with a phase and an approximate date:
> **P1** planning and data model (~Nov 16-17) - **P2** first working app (~Nov 17) - **P3** fixes from your QA testing (~Nov 17-19) - **P4** page split, on-screen popups, receipt page (~Nov 19-20) - **P5** accounts, Slack, stock alerts, security (~Nov 21-30) - **P6** Claude Code, git workflow, security review (Dec 11 on).
> Treat the dates as approximate; the order of events is reliable.

---

## 1. What this is

A small web app for tracking supplier orders and stock at physical locations.

- Log orders (one order = a header plus one line per product) with full unit costs.
- Record deliveries (partial deliveries are supported) and usage at each site.
- A red **Tasks** badge counts orders placed outside the system that still need logging.
- A dashboard shows orders and spend over time, top 5 SKUs, weekly usage (3 heaviest weeks flagged) and **lead-time alerts**.
- Each site has a QR code. Scanning it opens that site's page to record usage and deliveries.
- Order history, editing, deleting, and a **Scan receipt** page (copy-and-paste route using claude.ai) exist.

**Alert rule (the heart of the system).** For each SKU **and supplier**, the baseline lead time is the average lead time of the **3 most recent earlier orders that have arrived**. An order alerts when its lead time (or, if not yet arrived, the days it has been waiting) is **more than baseline + 2 days**. Fewer than 3 arrived orders = no baseline = no alert. The 2 days is `app_settings.alert_grace_days`.

## 2. Accounts and addresses (none of these are secrets)

| Thing | Value |
|---|---|
| GitHub repository | https://github.com/deanymar/dog-stop-inventory (public) |
| Live site (GitHub Pages) | https://deanymar.github.io/dog-stop-inventory/ |
| Supabase project URL | https://mksihwrogjvvldttlovv.supabase.co |
| Planning document | https://claude.ai/artifact/KgK9ej5f57MgpsdF2YSmC8 |
| Supabase build brief | https://claude.ai/artifact/EoSutgNUe6twkiKNvdVVRf |
| QA test plan | https://claude.ai/artifact/1cf8eqHbxdbgPSyNYqsf1L |

**Not stored anywhere in this repository (keep it that way):** the Supabase **secret** key, any Slack bot token, any Anthropic API key. The publishable key in `config.js` is public by design and is protected by Row Level Security.

## 3. Architecture

```
 Phone / laptop browser
   |  loads static files (HTML, CSS, JS) from GitHub Pages   <- no server code of ours
   |  runs the JavaScript in the page
   v
 supabase-js (library, loaded from jsDelivr CDN)
   |  HTTPS + the signed-in user's login token
   v
 Supabase project:  Auth (logins)  +  Postgres database  +  Row Level Security (who may see/change what)

 Supabase Edge Functions (server code, holds the secrets):
   manage-users  (create logins, reset passwords, turn accounts off)  source: supabase/functions/manage-users/
   send-alerts   (Slack messages, manual button + daily schedule)   source: NOT in the repo yet (copy it from the dashboard)
```

**Why this shape [P2].** You wanted HTML files you could put on GitHub and connect to Supabase. A static site has nothing to host or patch. All real protection is in Supabase's Row Level Security, because anything in the browser can be read by a visitor.

## 4. Files

The website files sit at the top level of the repo (GitHub Pages serves `main` root). Everything else is in folders.

| File | Page / role |
|---|---|
| `index.html` | Dashboard (home) |
| `log.html` | Log order |
| `scan.html` | Scan receipt (copy and paste route) |
| `history.html` | Order history, edit lines, close orders with a reason |
| `tasks.html` | Pending tasks (the badge) |
| `sites.html` | Sites and QR labels |
| `setup.html` | Suppliers and SKUs |
| `site.html` | Site page opened by QR code: stock, usage, deliveries |
| `account.html` | Your details (read-only) and change password |
| `people.html` | People (admin only): add, edit, reset password, turn off |
| `app.js` | Shared code used by every page |
| `style.css` | All styling |
| `config.js` | Supabase URL and publishable key (the only file to edit when moving projects) |
| `supabase/functions/manage-users/index.ts` | Edge Function source (create logins, reset passwords, turn accounts off); deployed in Supabase, not on GitHub Pages |
| `README.md`, `CODE_MAP.md`, `PROMPTS.md` | Documentation (PROMPTS.md is history only from P6 on) |
| `CLAUDE.md` | Brief for Claude Code: stack, hard rules, how to verify, git workflow. Replaces the old HANDOFF.md idea |
| `.claude/settings.json`, `.claude/commands/` | Claude Code permissions (push to `main` blocked, `.env` unreadable) and the `/feature`, `/check`, `/docs` commands |
| `tests/qa.js`, `tests/package.json` | Automated smoke tests: `cd tests && npm install && npm test` |
| `CONTRIBUTING.md`, `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/` | Process: branches, where changes go, deploy order; PR and issue forms |
| `.github/workflows/qa.yml` | Runs the tests on every pull request and push to `main` (GitHub > Actions tab) |
| `supabase/migrations/` | SQL database changes, one numbered file each, from P6 on |
| `supabase/SECURITY_REVIEW.md` | Status and findings of the Supabase security review |

No build step and no npm for the website itself. npm is used only inside `tests/`.

## 5. Rebuild from scratch (disaster recovery)

1. **Supabase:** create a project. Run the prompts in `PROMPTS.md` in order (sections A to F) in the Supabase SQL assistant, always asking it to *show the SQL first*. Check each result against section 6 below.
2. **Auth:** Authentication > Users > Add user (email + password, auto-confirm). Insert a row in `profiles` with that user's id and role `admin`.
3. **Config:** put the new Project URL and publishable key in `config.js`.
4. **GitHub:** create a public repo and push this repo to it (`git push`), keeping the folder layout in section 4.
5. **Pages:** repo Settings > Pages > Deploy from a branch > `main` / root. Wait about two minutes.
6. **Supabase URL settings:** Authentication > URL Configuration: set Site URL to your Pages address.
7. **Data:** sign in, then Setup (suppliers, SKUs) and Sites. Print QR labels from the Sites page **after** the address is final (the QR code contains the address).
8. **Test:** run the QA plan.

If only the website broke: revert the bad commit (`git revert <commit>`, or the Revert button on the merged pull request on GitHub) and push. Every change is in git history.

## 6. Database as intended

> The Supabase AI built these tables and then a fix-up prompt renamed and corrected them. **Verify names in the Table Editor** - the schema you shared on Nov 19 differed from the brief in places (capital letters, typos, missing constraints). The app expects exactly the names below.

| Table | Columns (key points) |
|---|---|
| `suppliers` | `supplier_id` (auto), `name` (unique), `notes`, `is_active`, `created_at` |
| `sites` | `site_id` (auto), `name`, `site_code` (unique, lowercase letters/digits/hyphens), `notes`, `is_active`, `created_at` |
| `skus` | `sku_id` (auto), `sku_code` (unique), `description`, `unit_of_measure`, `is_active`, `created_at` |
| `app_settings` | one row; `alert_grace_days` default 2 |
| `orders` | `order_id` (auto), `order_number` (from the supplier), `supplier_id`, `site_id`, `order_date`, `created_by`, `created_at`; **unique (`order_number`, `supplier_id`)**; also unique on the capitalised number per supplier (migration 015) |
| `order_lines` | `order_line_id`, `order_id`, `sku_id`, `quantity_ordered`, `unit_price`, `unit_freight`, `unit_duty`, `unit_other`, **generated** `landed_unit_cost` (sum of the four unit costs) and `line_spend` (landed x quantity, 2 decimals); **unique (`order_id`, `sku_id`)** |
| `inventory_records` | `inventory_id`, `order_id`, `sku_id`, `arrival_date`, `quantity_received`; composite foreign key (`order_id`, `sku_id`) to `order_lines` |
| `usage_events` | `usage_id`, `site_id`, `sku_id`, `event_type` (use, waste, adjustment), `quantity_change` (negative = used), `note`, `recorded_by`, `created_at` |
| `pending_tasks` | `task_id`, `task_type`, `reference`, `sku_id`, `site_id`, `status` (open/done), `completed_order_id`, `supplier_id` and `order_date` (both optional, migration 016), `created_at`, `completed_at` |
| `sku_baseline_overrides` | `sku_id`, `supplier_id`, `baseline_days` (manual baseline, optional) |
| `profiles` | `user_id` (= Supabase user), `display_name`, `role` (admin, purchaser, site_staff); added in P5: `username`, `first_name`, `last_name`, `position`, `employment_date`, `is_active`, `last_login` |
| `receipt_scans`, `item_aliases`, `supplier_aliases` | P5 learning loop (see D28): review log with corrections; remembered item wording per supplier -> SKU; remembered supplier wording -> supplier |
| `ai_usage_log` | P5: `event` (prompt_copied, receipt_saved), `source` (copy_paste, api), counts and optional tokens/cost, `created_by`, `created_at` |
| `site_assignments` | `user_id`, `site_id` (which sites a site_staff user may use) |
| `supply_requests` | `request_id`, `site_id`, `requested_by`, `needed_by`, `note`, `status_id` (-> `supply_request_status_lkp`: open, ordered, cancelled), `created_at`; RLS: admin and purchaser all, site_staff read assigned sites |
| `supply_request_lines` | `request_line_id`, `request_id` (cascade delete), `sku_id`, `quantity`; unique (`request_id`, `sku_id`) |
| `pending_tasks` (added P6) | `supply_request_id`, `claimed_by`, `claimed_at` (nullable) |

**Views** (saved queries): `v_order_line_status`, `v_sku_baseline`, `v_lead_time_alerts`, `v_stock_on_hand`, `v_order_metrics`. The app reads only **`v_lead_time_alerts`**. Stock on hand is computed in `site.html` (decision D11).

**Database rules:** arrival date cannot be earlier than the order date (trigger on `inventory_records`); quantities > 0; costs >= 0; use/waste quantities negative; stock below zero is allowed (flagged on screen).

**Security (Row Level Security):** on for every table; signed-out visitors get nothing. Roles: `admin` everything; `purchaser` reads everything and edits suppliers, orders, lines, deliveries, tasks; `site_staff` only their assigned sites. Every signed-in user can read their own `profiles` row (needed so the app can learn the role). If dropdowns are empty or deletes say "Nothing was deleted", suspect a missing policy first.



### Deploy manage-users (needed for People: add person, reset password, turn off)

1. Supabase dashboard > **Edge Functions** > **Deploy a new function** > **Via Editor**. Name it exactly `manage-users`.
2. Paste the **whole** file `supabase/functions/manage-users/index.ts`. If a function with that name already exists, open it and replace all its code. Click **Deploy**.
3. Check **Edge Functions > Secrets**: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` should be listed. If the service role key is not there (the new API-key system), add a secret named `ADMIN_KEY` holding your **secret** key (`sb_secret_...`). Never paste that key in a chat or a file.
4. Leave **Verify JWT** on.
5. In the app: People > Add a person (tick at least one site for site staff). A popup shows the username and a temporary password, once.
6. Sign out, sign in with that username and password, open Account and change the password.
7. If Supabase refuses the hidden sign-in address (the red bar says so), change `AUTH_DOMAIN` in `config.js` to a domain you own and try again. Choose the domain BEFORE creating real accounts: existing logins keep the address they were created with.
8. The dashboard editor has no version history, so keep this file in GitHub as the master copy.

### Security (what protects what)

| Layer | Status |
|---|---|
| **Row Level Security** on every table; signed-out visitors get nothing | Built (verify with PROMPTS.md S2) |
| Public sign-ups switched off; admins create all accounts | **You must check the setting** (S1) |
| Passwords: admins never type them (random temporary ones), min 8 characters, change on Account page | Built |
| Accounts turned off instead of deleted; turned-off people are signed out at their next page load | Built |
| Sign out other devices / everywhere | Built (Account page) |
| Idle sign-out (60 min) | Built |
| Audit trail of account changes and sign-ins (`security_log`) | Written (S3), not run |
| Two-step verification | **Not built** (decision needed) |

**Two-step options.** (A) *Authenticator app* (Supabase built-in TOTP): free, the database can REQUIRE it through the `aal2` level in a restrictive policy, nothing custom to break; each person needs an authenticator app on a phone. (B) *Code by Slack direct message*: possible with a custom Edge Function that sends a 6-digit code to the person's Slack member ID and a "verified sessions" table that every policy checks; people already use Slack, but it is custom code touching every policy, depends on Slack being up, and Slack is only as safe as that person's Slack login. Supabase's own MFA docs (checked Nov 25) describe TOTP and phone factors and the policy pattern for enforcing them. (C) Both: authenticator app as the factor, Slack for alerts only.

## 7. Business rules

1. Order ID from the supplier is unique **per supplier**, ignoring capital letters and spaces at the ends. Orders are saved in capitals (migration 015, D57).
2. One SKU appears once per order.
3. Landed unit cost = price + freight + duty/tax + other. Line spend = landed cost x quantity ordered.
4. Lead time = first delivery date - order date (partial deliveries: the first counts).
5. Stock on hand at a site = deliveries received at that site - usage there. Usage is never tied to a specific delivery.
6. Alerts as in section 1. In-transit orders alert once overdue.
7. Spend is counted by **order date** using quantity ordered.

- Sales tax (D69, Texas): tax per line = (line item cost + its share of shipping) x 8.25%, rounded to the cent. Shipping is split by each line's share of the item cost, leftover cent to the largest line. The printed tax on the receipt is compared, not stored. Tax-exempt items are not handled yet.

## 8. Decision log

| ID | When | Decision | Why |
|---|---|---|---|
| D1 | P1 | Order header table + order line table | You asked for it, and it handles multi-product orders |
| D2 | P1 | Stock tracked per SKU with a delivery record per receipt; no per-item or per-batch matching | You cannot tell which delivery an item came from; per-item tracking would never be kept up |
| D3 | P1 | Baseline = rolling average of last 3 arrived orders, per SKU **and supplier**; alert > baseline + 2 days | Your original "first order = baseline" is fragile (one odd order poisons everything); you chose a rolling average and said you buy the same SKU from different suppliers |
| D4 | P1 | Lead time measured to the first delivery | Your answer to the partial-delivery question |
| D5 | P1 | USD only, no currency column | Your answer |
| D6 | P1 | No photo attachments, no data import, no offline scanning | Your answers (offline: "not really relevant"); offline adds heavy complexity |
| D7 | P1 | Alerts by Slack/email first; the manager chooses the channel; recipients stored in a table | Your answers; push notifications are hardest (iPhone needs home-screen install) |
| D8 | P2 | Static site on GitHub Pages + Supabase, no server of our own | You wanted HTML files for GitHub |
| D9 | P2 | Publishable key in `config.js` | Designed to be public; protected by Row Level Security |
| D10 | P2 | Hand-drawn SVG charts, no chart library | Fewer files and third parties to trust |
| D11 | P2-P3 | Dashboard totals and site stock are computed in the browser, not by database views/functions | The AI-built views were renamed and unreliable; browser code is easier to inspect. Revisit past ~10,000 orders |
| D12 | P3 | Keep auto-number ids; add separate `order_number`, `sku_code`, `site_code` text columns | Supplier order numbers can repeat across suppliers; ids are safer keys. Recommended by Claude, accepted when you ran the fix-up |
| D13 | P3 | `W` for plain writes, `Q` for reads; green/red bar moved to the top | Success was being read as failure after inserts; the bottom bar was missed |
| D14 | P3 | Deleting something that is in use is blocked with an explanation; deleting an order removes its lines and deliveries (after a popup) | Protects history while still allowing clean-up |
| D15 | P3 | Enter key clicks the section's main button | Your request |
| D16 | P3 | Stock below zero is allowed but shown in red | Your choice: flag, do not block |
| D17 | P3 | Weekly usage flags the 3 heaviest weeks in the range | Starting assumption; alternative is "well above average" |
| D18 | P4 | One HTML file per tab; shared `app.js` and `style.css`; the Tasks hand-off uses sessionStorage; QR links now `site.html?s=<code>` | Your request. Old printed QR labels stop working |
| D19 | P4 | On-screen confirmation window instead of the browser popup | Your request |
| D20 | P4 | Receipt scanning by copy and paste through claude.ai | Free Claude plans have no API access (checked in Anthropic support docs, Nov 20) |
| D21 | P4 | Profile menu on the right side | Your correction ("a classic layout") |
| D22 | P4 | Deleting a SITE that is in use offers "Delete site and its data" (orders, lines, deliveries, usage, tasks) after a popup listing the counts. Suppliers and SKUs in use stay blocked | You deleted a site's deliveries from its QR page but the site would not go, because orders still pointed at it. Sites are the only item where cascading is offered since history is not rewritten for other items |
| D23 | P4 | The menu collapses into a hamburger on screens under 800px wide, on every page (shared bar in `app.js`, rules in `style.css`); wide screens keep the full bar | Your phone screenshot showed the links wrapping into a tall block. A shared bar means one change covers all pages. To make it a hamburger on desktop too, remove the `@media(max-width:800px)` wrapper around the `.hb`, `nav` rules in `style.css` |
| D24 | P5 | People sign in with a USERNAME. The app turns it into a hidden address `<username>@<AUTH_DOMAIN>` (config.js); anything typed with `@` is used as an email | Supabase has no native username login (checked online Nov 21). A database lookup by username would let strangers test which usernames exist |
| D25 | P5 | Account details live as new columns on the existing `profiles` table (username, first/last name, position, employment date, is_active, last_login), not a second table | One row per login cannot drift out of step with a second table |
| D26 | P5 | Creating logins, resetting passwords and turning accounts off go through the Edge Function `manage-users` (admin check first). Admins never type a password: the page makes a temporary one and shows it once | The admin key must never be in a browser file; no password field to mistype. Accounts are turned off, not deleted, so order history keeps its author |
| D27 | P5 | Prompt/usage tracking: `ai_usage_log` counts prompts copied and receipts saved; tokens and cost columns exist but fill only if scanning ever uses the Claude API | The copy-and-paste route runs on your claude.ai plan, which the app cannot see. Shown to admins as a card on the dashboard |
| D28 | P5 | Receipt learning loop: the app remembers which SKU and supplier you chose for the wording on a receipt (`item_aliases`, `supplier_aliases`) and logs every review with its corrections (`receipt_scans`); the dashboard shows corrections per receipt and % matched correctly | You asked whether corrections could make it better over time. The Claude model itself does not learn from them, so the learning lives in your data: matching improves, reading accuracy does not. The logged edits are the evidence for improving the prompt by hand |
| D29 | P5 | Dashboard buttons Send to Slack and Send test message (admins only) call the Edge Function `send-alerts`; the answer shape is fixed in PROMPTS.md L | You asked for a button. The Slack token stays a server secret; `alert_notifications` stops double posts |
| D30 | P5 | Order history has Export to Excel: a real .xlsx (SheetJS 0.18.5, cdnjs, pinned) with one row per order LINE, real numbers, exactly the filtered rows; falls back to .csv if the library cannot load | You asked for it. One row per line is the shape Excel pivots need |
| D31 | P5 | Stock alerts: percent used = used since the last delivery / stock right after it; levels 50, 75, 100 (settings `stock_alert_1..3`); each level fires once per delivery cycle per recipient (`stock_alerts_sent`); lower levels skipped when a higher one is crossed at once | You asked for messages at 50%, 60-75% and 100% used up. No per-item par levels to type. The middle level is 75 unless you choose 60-70 |
| D32 | P5 | Slack numbers are shown rounded DOWN; automatic daily run uses a `CRON_SECRET` header because a schedule has no logged-in admin | You asked for floored numbers (note: floored separately they may not add up by 1) and for automatic messages |
| D33 | P5 | The app name in the top bar links to the dashboard. The hamburger appears ONLY when the menu links genuinely do not fit on one line: `fitNav()` in `app.js` measures the bar and adds class `compact` to the header (replaces the earlier fixed 800px rule) | You asked for the link, and reported the hamburger showing on your computer. A fixed width cannot know your screen, browser zoom or number of links (admins also get People), so it now measures. If your window is truly too narrow for the links, the hamburger still appears, by design |
| D34 | P5 | People and Account pages redesigned (tiles, access guide, search and filters, avatars, tenure, last sign-in, username suggestion, strength hint, sign out other devices, sites you can use) | You said take creative liberties. Everything is derived from data already stored; no photos or extra personal data |
| D35 | P5 | Idle sign-out after 60 minutes (`IDLE_MINUTES` in config.js) | First slice of the security work; protects an unattended counter computer. A browser timer only: the database rules are the real protection |
| D36 | P5 | Security is staged: (1) settings and audit (PROMPTS.md S), (2) audit log, (3) two-step verification once a method is chosen. Two-step is NOT built yet | Two-step touches every database policy; it needs one decision from you and a careful rollout so nobody is locked out |
| D37 | P5 | `manage-users` is hand-written source in the repo (`supabase/functions/manage-users/index.ts`) and pasted into the dashboard, instead of being generated by an AI prompt | The AI-generated version was profile-only and failed with "user_id must be a valid UUID" on Add person; writing it removes the guesswork. It also checks the caller is an active admin BEFORE any admin call |
| D38 | P6, Dec 11 2026 | Develop with Claude Code on a local git clone: branch -> tests -> pull request -> merge. `CLAUDE.md` briefs every session; `.claude/settings.json` blocks direct pushes to `main` and reading `.env`; GitHub Actions runs the tests on each pull request | `main` is the live site. Uploading files one by one let mismatched versions go live (the hamburger incident) and left no review step |
| D39 | P6, Dec 11 2026 | Tests moved to `tests/` with a `package.json`; the hardcoded chat path removed; failures now exit with an error. `index.ts` moved to `supabase/functions/manage-users/` | The repo did not match its own docs, and the tests could not run outside the original chat sandbox |
| D40 | P6, Dec 11 2026 | Database changes go in `supabase/migrations/NNN_name.sql` (reviewed, run by Dean, then committed); PROMPTS.md is frozen as history | A prompt does not say what SQL actually ran. Git should show what the database looks like |
| D41 | P6, Dec 11 2026 | Removed the unused Slack Bolt starter template | Slack runs through the `send-alerts` Edge Function (D29, D32). The template's own agent rules ("no code comments") contradicted this repo's style |
| D42 | P6, Dec 11 2026 | GitHub Flow: `main` = production, short-lived `<type>/<name>` branches (feature, fix, db, security, docs, chore, hotfix), PR template with deploy order and rollback, squash merge. No long-lived develop/staging branch | One maintainer and auto-deploy from `main`; a develop branch adds merge work without a staging site to test on. Revisit with a second developer or a staging Supabase project |
| D43 | P6, Dec 11 2026 | Security review fixes: site staff may edit/delete their own usage and delivery entries for 24 hours; costs stay visible to site staff for now ("hide costs" is on the roadmap); deactivated users lose RLS access immediately (`is_active` in the role helpers); public sign-up, magic links and OTP are off; minimum password 8 | Fixes real gaps without a site rewrite. Costs are hidden only with page changes plus a view, which is a separate piece of work. See `supabase/SECURITY_REVIEW.md` |
| D44 | P6, Dec 11 2026 | An admin may type the temporary password when adding a person or resetting one (empty box = random 10 characters as before). Typed text is used exactly as typed; under 8 characters or leading/trailing spaces are refused. The 8-character minimum stays. The Account page now asks for the current password, so "Require current password when updating" can be turned on (F22) | Admins need to hand someone a password they can say out loud. Known risk: admin-typed passwords tend to be weak and get reused, and nothing forces a change at first login yet, so that change is next in line |
| D45 | P6, Dec 11 2026 | `DESIGN.md` holds the visual rules (one teal accent, amber and red for state, status always shown with a word, 16px fields, 44px phone taps, flat cards, system fonts, no AI-style decoration). The palette in it is a proposal until Dean approves a mockup. `/design` is the triage command for visual changes | Keep the look consistent and simple across many small Claude Code sessions, and fix measured contrast and phone-usability problems without a redesign. Builds on the style.css rule "no web fonts" and D10 (hand-drawn charts) |
| D46 | P7, Dec 13 2026 | Lead-time alerts: repeat reminders every 3 days until the order is closed, cancelled or deleted (the first send is new, then reminders, then old). One table per Slack message, sections New, Reminders, Still open. Arrived-late lines stay in the Slack message but leave the dashboard list once posted. Alert statuses live in `alert_status_lkp` (integer `alert_status_id` key, text `status_code`); `alert_notifications` stores the integer id. Admin-only send hour in Central time (`app_settings.alert_send_hour`, hourly job). Partial orders are a flag (`is_partial`), not a tile. Dashboard KPI row (placed, arrived, open, closed) drills down to a list | A purchaser needs to see what is still on its way and when to act. Reminders stop when the order closes, so nothing repeats forever. Integer keys plus a lookup table mean a new status is a row, not a schema change. See migrations 008 and 009 |
| D47 | P7, Dec 13 2026 | Two more alert statuses: `long overdue` (in transit, more than 14 days past baseline + grace; same lines alert as before, labelled harder) and `partial overdue` (first delivery came, a line is short, and the days since the ORDER date are past baseline + grace). Priority: arrived late, then partial overdue. Slack status words: Arrived, In transit, Long overdue, Partial | A short or half-delivered order that arrived on time was invisible to alerts. Long waits deserve a stronger word. New statuses are lookup rows plus one view rule (migration 010) |
| D48 | P7, Dec 14 2026 | The dashboard Lead-time alerts table now rounds Days, Baseline days and Days over DOWN, the same as the Slack message (extends D32). Before, the dashboard rounded to one decimal (13.67 showed as 13.7) | Dean's QA test B9: the dashboard and Slack must show the same numbers, and README 7 says alert numbers are rounded down. Floored numbers can differ by 1 from a sum, as noted in D32 |
| D49 | P7, Dec 14 2026 | Dashboard date range: quick buttons 30 / 60 / 90 days (90 is the default and starts selected) set both dates and apply. The From date cannot be after the To date, and the To date cannot be after today. Typing a bad range and pressing Apply shows "The From date must be on or before the To date." and does not reload | Dean's QA tests A8 and D6: the calendar should not allow a bad range, and he wants a one-tap 30 / 60 / 90 days filter. "Today" still uses the UTC date until the site timezone fix (F1) |
| D50 | P7, Dec 14 2026 | The admin send time picker sits at the TOP of the Lead-time alerts card, under the header and above the table, so it stays reachable with hundreds of rows. Line chart labels: the first label starts at the left edge and the last ends at the right edge (they were centred and got cut off), with more room above the top point | Dean's QA tests C1 and D1/D2 (screenshot Dec 14): controls must not be buried under a long table, and value and month labels must not be clipped |
| D51 | P7, Dec 14 2026 | The send time picker remembers the saved hour in the page (`sendHour`), so redrawing the dashboard shows it at once. Before the first load it says "Loading..." and is disabled; if the hour cannot be read it says "Not available" and stays disabled. It never shows a wrong 12:00 AM | Dean saw the picker flash 12:00 AM for a split second after pressing the 30 / 60 / 90 day buttons (found during QA, Dec 14). A picker that shows a wrong hour invites a wrong save |
| D52 | P7, Dec 14 2026 | One BUSINESS TIMEZONE for the whole app, set by an admin on the People page, Business settings card (`app_settings.business_timezone`, default America/Chicago, US choices Eastern, Central, Mountain, Arizona, Pacific, Alaska, Hawaii). It decides what "today" is: dashboard Days, the From and To dates and the 30 / 60 / 90 buttons, default dates on the order, delivery, scan and history pages, the usage-by-day filter, the alert view's waiting days, the hour the automatic send runs, and the date in the Slack title. Changing it asks first. Pages read it through `get_business_timezone()` (site staff cannot read the settings table) and fall back to Central if it cannot be read. NOT per site | QA test A4: after 6 PM Central the UTC date is already tomorrow, so Days was one too high and evening defaults were tomorrow's date. Dean chose an admin-set setting over a per-site timezone (one location today; per-site can be added later behind the same helpers). It is a saved setting, not the admin's computer clock, so nothing shifts when an admin travels. Replaces the hardcoded Central in the hourly job and the Slack date |
| D53 | P7, Dec 14 2026 | KPI tiles FOLLOW THE SKU FILTER. With a SKU picked, each tile counts that SKU's order lines (big number) and shows the all-SKU order count small after a slash, like `12 /92`. Without a SKU, tiles are unchanged (orders). Line states: Closed (the order is closed), Arrived (that SKU has a delivery on the order), Open. Read from the new view `v_order_line_state` (migration 012). If the view cannot be read the tiles quietly count orders | QA A8 / F5: Dean wants to know exactly what happened to one SKU. A two-line order can have one line arrived and one open, so a SKU count cannot come from the per-order view. The small number is the order count (what the tile showed before), so nothing is lost. Closed is decided per order, so a SKU's Closed number is its lines on closed orders |
| D54 | P7, Dec 14 2026 | The second tile row FOLLOWS THE SKU FILTER too. With a SKU picked: Total spend and Units ordered show that SKU big and the all-SKU number small (`$500 /$2,600`); Open alerts shows that SKU's alert lines and the all-SKU count small (`1 /3`); Avg landed cost shows the SKU's own average big and the dollar difference from the all-SKU average small (`$6.25 /−$1.00` when all SKUs average $7.25; + dearer, − cheaper). No SKU picked: unchanged | Dean after testing D53: the top row worked but the second row did not feel consistent. The SKU's own average stays the big number; the small gap to the average of everything is what lets him compare (Dean's example: $6.25 /−$1 when all SKUs are $7.25). All numbers use the same date range. The alerts TABLE below still lists every alert (not filtered) |
| D55 | P7, Dec 14 2026 | The trash can on the ORDER HISTORY page now CLOSES the order instead of deleting it. A popup asks for a reason from a dropdown (table `close_reason_lkp`, integer key `close_reason_id`; "Other" is always the last choice, whatever its sort order; seeded: Cancelled no longer needed, Duplicate order, Wrong item ordered, Supplier could not ship, Received order complete, Other). The order, its lines and its deliveries stay. History shows status Closed with the reason under it. The status filter has Closed plus a "Closed because" group listing EVERY reason in `close_reason_lkp` (a new row appears there by itself; a reason no order used yet just shows no orders; an inactive reason shows only if an order has it; the four fixed statuses always show); a closed order has no trash can. Closing sets `closed_at` and `close_reason_id` only, through `close_order(order id, reason id)` (admins and purchasers). The orders table has NO reason text (migration 014 dropped it); the words come from `close_reason_lkp`. Closed orders leave the alerts, so reminders stop | Dean (QA A5/F2): keep the order and its history, track WHY it was closed. Dean: the orders table needs only the reason id. The views `v_order_status` and `v_order_line_state` still show a `close_reason` column, now read from the list, so the dashboard Closed list needs no change; renaming a reason once changes it everywhere. New reasons are new rows in the table (no code change). No reopen button yet. The old delete-order path in `bindDel()` is no longer reachable from any page |
| D56 | P7, Dec 15 2026 | The hourly Slack job waits up to 30 SECONDS for the function (`timeout_milliseconds := 30000` in `send_alerts_hourly.sql`), not pg_net's default 5 | The 8 AM run on Dec 15 timed out at 5 s (function cold start, no reply recorded). Nothing was due that day so nothing was lost, but on a day with alerts a cut-off call risks a half-finished send (posted to Slack but not logged, so it repeats). To check a run: `select status_code, timed_out, error_msg from net._http_response order by created desc limit 5;` |
| D57 | P7, Dec 15 2026 | Order numbers are saved in CAPITAL letters with the spaces at the ends removed, and one supplier cannot have two orders whose numbers differ only in capitals (migration 015, a unique index on the uppercase number per supplier). Found by QA E4 (`logqa-001` was accepted next to `LOGQA-001`) | A lazy or repeated entry should not create a second order. The database rule is the real protection; the page change keeps the stored text consistent |
| D58 | P7, Dec 15 2026 | The Log order page reads a task handed over from Pending tasks and removes it from the browser at once. Opening Log order from the menu, after leaving, or after signing out and in no longer pre-fills an old task | QA I4: a task stayed in the browser until an order was saved, so an old order number, SKU and site came back. Pre-fill from a task still works when it is clicked from Pending tasks |
| D59 | P7, Dec 15 2026 | The Log order cost preview uses exact decimal maths and rounds half up, the same as the database (QA B4). A price of 3.335 x 3 now shows $10.01, as saved. Scan receipt preview is unchanged for now | The browser's decimal maths gave $10.00 while the database stores $10.01. The stored value is always the one the database computes; the preview must match it |
| D60 | P7, Dec 15 2026 | Only admins see "+ Add new SKU" (Log order, Scan receipt) or the SKU add form (Setup). Purchasers can still add suppliers. The database already allowed only admins to add SKUs (QA G6) | The page offered an action the database then refused. Hiding it removes the error; the database rule stays the real protection |
| D61 | P7, Dec 15 2026 | Order date on Log order: the calendar stops at today (future dates are greyed out); an empty box uses today's date in the business timezone; a future date that still gets through is refused with "The order date cannot be later than today." (QA H2, H3) | Dean: always have a default date, use today, grey out the future. A raw database message for an empty date was the H3 failure |
| D62 | P7, Dec 15 2026 | Order history shows order numbers on one line: the first 8 characters, then "…" when longer. The full number is in the hover tooltip and in the opened row. The entry box is not capped (QA H1) | Dean: the single line should hold 8 characters and the rest should be reachable by hover or click. A long number wrapped and made its row taller. The entry limit is a separate decision, not made here |
| D63 | P7, Dec 15 2026 | A pending task can carry the supplier and the order date (migration 016, IDs and dates only). Clicking Log order fills order number, supplier, destination and order date | Dean: the whole top of the order should already be filled when the order number is known. The supplier is stored as an ID, never as text |
| D64 | P7, Dec 15 2026 | Line checks run when Add line is pressed: a negative cost (price, freight, duty or other) is refused in words; zero is allowed. A quantity over 150, or a unit price under 1 on a quantity over 1, asks "Add this line?" before it is added. Nothing is blocked by the confirmation. Order checks stay on Save order. The save-time check stays as a backstop (QA C8, Dec 15 2026) | Dean: check each line where it is entered, so a mistake is caught before the order is saved. Thresholds are set by Dean: 150 units and a unit price under 1 |
| D65 | P7, Dec 16 2026 | AI receipt scanner database (migrations 017-019): receipt, read, review, alias, hint and price tables with RLS; private `receipts` storage bucket; AI switch and limits in `app_settings`, off by default. Receipts uploaded while the AI switch is off are held (`read_state`) and read later in one batch. Admin and purchaser approve, site staff upload only. Empty test SKUs, suppliers, sites and orders cleared (truncate, Dec 16) | Phase 1 of docs/receipt-ai/PLAN.md, approved by Dean. Holding receipts lets the AI be switched on and off without losing uploads. Purchasers may also upload (not limited by decision F) |
| D66 | P7, Dec 16 2026 | The scan page is a camera or file button (phones open the camera) instead of copy and paste. Each upload is stored in the private `receipts` bucket, fingerprinted so the same file is never saved twice, and waits as `held` until its details are entered. Details are typed in for now; the AI reader (Phase 3) will read held receipts later. Decision B: order costs are split to the cent and the leftover cent goes to the largest line. Decision C: no default supplier; the user picks one | Dean asked for a photo button or upload, not copy and paste. Upload and hold works with the AI off, so nothing is spent. Pick the review step carefully: Phase 3 must read only receipts still pending, because saved receipts keep read_state held |
| D67 | P7, Dec 16 2026 | Admin Claude API page (`claude-api.html`): AI switch (asks first), monthly budget, scans per person per day, model names, retry rule. Admin only, enforced in RLS and the page gate. Makes no AI calls | Built ahead of Phase 3 at Dean's request so the settings exist before the reader. Cost figures come from `receipt_reads` and stay empty until the reader runs |
| D68 | P7, Dec 17 2026 | Receipt matching memory (PLAN 7.1-7.2): up to 3 similar SKUs are offered as buttons and never preselected; an admin choosing + New SKU is first asked "Did you mean" with the similar SKUs (Cancel leaves it blank); a similar supplier name is shown, never picked | Dean's rule that the system never picks a match for the user. Duplicate SKUs are stopped by the learned item alias (already live) plus the suggestion step. Word-overlap similarity runs in the browser for now; pg_trgm in the database is deferred, so no migration is needed |
| D69 | P7, Dec 17 2026 | Sales tax on Scan receipt (all current orders are in Texas). Each line's tax = (the line's item cost + its share of shipping) x 8.25%, rounded to the cent, and saved as that line's duty/tax per unit. Shipping is split across lines by each line's share of the item cost (line item cost / order item total x shipping), rounded to the cent, with any leftover cent on the largest line. A free-shipping credit is taken off shipping before the split (see the cent-rounding fix). The printed tax is not stored: if the calculated total differs from it, the save message says so and the order still saves. Not built yet: tax-exempt items (the Texas rule would give them $0 tax and no tax on their share of shipping) and any other state. To change this later: change `TAX_RATE` and the rule text in `scan.html` (save step, marked D69) and this row together, then update the test 'tax is worked out per line' in `tests/qa.js`. Other alternatives considered: a flat average per unit ($4.99 / 6 = 0.83 each) gave a 1-cent difference from the whole-order tax, so it was not used. |
| D70 | P7, Dec 18 2026 | Ordered date on Slack review tasks. Clicking Read with AI puts the printed order date on the receipt's open task (`pending_tasks.order_date`) and on the form. If no date is printed, the date is today in America/Chicago. A failed read also sets today (Chicago). Saving the order writes the form's date to the task it closes, so an edited date follows through | Dean: the Tasks page showed a blank ordered date for Slack receipts. Today is the Chicago date, not UTC, so the date does not roll over at 6 PM. To change: `todayCentral()` and `setTaskDate()` in `scan.html` (marked D70) and the test 'ordered date follows the receipt (scan.html)' in `tests/qa.js` |
| D70 | P7, Dec 17 2026 | Supplier suggestions on Scan receipt: a spelling match is offered only at 85% or more (was 60%, which offered Ten West for Test Pet Supply Co at 65%); the word-overlap fallback needs 50% or more (was 40%). Suggestions are never picked unless 100%. | Dean's call after a bad 65% suggestion. Distinctive-word matching was considered and left out as too complex for now |
| D71 | P7, Dec 21 2026 | Product groups: every SKU belongs to one group (required; many SKUs per group). Admin only adds, renames and moves SKUs between groups (on setup.html, and a picker for new SKUs on Log order and Scan receipt). Groups cannot be deleted (database foreign key). Renaming a group changes it for all its SKUs, after a warning with the count. Names are refused when their key matches or they are 0.95 or more similar (Jaro-Winkler, database trigger in migration 026); 0.85 to 0.95 asks "Did you mean...?" in the browser. Existing SKUs go to the placeholder group "Unassigned" | Dean's request for store groups (kitchen, pet supplies). Groups are not deleted so history keeps its meaning; a placeholder keeps the group required without guessing. Browser and database rules are copies: app.js groupKey/jaroWinkler and migration 026 must change together. No new library (decision by Dean) |
| D72 | P7, Dec 21 2026 | SKUs are edited inline with a pencil (code, description, unit, group), not by a separate Move SKUs card. Save is refused if the code belongs to another SKU | Dean: the move card looked wrong; editing a SKU the same way as a group is simpler on a phone |
| D73 | P7, Dec 21 2026 | Dashboard product group filter. A Group dropdown sits beside the SKU dropdown; picking a group narrows the SKU list to its SKUs and, on Apply, every browser-computed figure (tiles, spend and units by month, top 5, weekly usage, lead-time alerts table, stock card) uses only that group's SKUs. Orders count when one of their lines is in the group. The group comes from `skus.product_group_id` already loaded in `S.skus`, so no database change. Slack sends still post every alert, unfiltered. |
| D74 | P7, Dec 21 2026 | Lead-time alerts view runs with the caller's rights (migration 027, `security_invoker`). Admin and purchaser unchanged; site staff see only their assigned sites' orders and no supplier-based alert rows. Advisor finding F29. |
| D75 | P6, Dec 25 2026 | Supply requests (migration 028, `request.html`). Staff ask for supplies a site needs; items are picked from the SKU list (code and description shown). The database function `create_supply_request` checks the person may use that site, then saves the request, its lines and one open pending task. A purchaser or admin claims the task (`claimed_by`, `claimed_at`; refused if already claimed), then Log order, where the items are listed and prices start empty. Site staff see only their assigned sites' requests. Open gap: a site or SKU with requests cannot be deleted until the requests are removed (the database blocks it). Security notes in `supabase/SECURITY_REVIEW.md` (Dec 25 2026). |
| D76 | P8, Dec 25 2026 | One menu item, **Orders**, replaces Log order and Scan receipt. Two tabs at the top of both pages: Type it in (`log.html`) and From a receipt (`scan.html`). The pages stay separate files, so the tested Log order page is unchanged. Menu highlights Orders on both. Pending tasks links are unchanged. |
| D77 | P8, Dec 25 2026 | Request supplies (`request.html`) uses the DOG System v2 look on that page only: `<body class="ds">` and a page style block, so `style.css` and every other page are unchanged. Choices: 48px touch targets, light mode only, brand red accent, uppercase wordmark only, 1080px width, no footer credit on this page. Form borders use `#686368` for the 3:1 contrast rule | Dean approved the look for one page first. The palette in DESIGN.md is still not approved, so the colours sit in the page until he signs off and then move to `:root` |
| D78 | P8, Dec 25 2026 | Sites and QR codes (`sites.html`) uses the same page-scoped DOG System v2 look as D77 (`<body class="ds">` and a page style block). Its card delete buttons get 44px touch targets. QR codes and `sitePath()` are unchanged | Second page in the one-page-at-a-time rollout, smallest first. Same choices as D77 |
| D79 | P8, Dec 25 2026 | Pending tasks (`tasks.html`) uses the same page-scoped DOG System v2 look as D77 and D78 (`<body class="ds">` and a page style block). Claim, Log order and Review receipt buttons keep their behaviour; card delete buttons are 44px. Logic is unchanged | Third page in the one-page-at-a-time rollout. Same choices as D77 |
| D80 | P8, Dec 25 2026 | Account (`account.html`) uses the same page-scoped DOG System v2 look as D77 to D79 (`<body class="ds">` and a page style block). Password change, sign-out buttons and the strength hint keep their behaviour; the hint's amber text now uses the darker `#854D0E` token, which passes contrast | Fourth page in the one-page-at-a-time rollout. Same choices as D77 |
| D81 | P8, Dec 25 2026 | Site page (`site.html`, the QR code landing page) uses the same page-scoped DOG System v2 look as D77 to D80 (`<body class="ds">` and a page style block). Edit and delete icons on the delivery and usage rows are 44px touch targets. Usage, delivery and stock logic is unchanged. `sitePath()` is unchanged | Fifth page in the one-page-at-a-time rollout. Same choices as D77 |
| D82 | P8, Dec 25 2026 | Setup (`setup.html`) uses the same page-scoped DOG System v2 look as D77 to D81 (`<body class="ds">` and a page style block). Rename and edit pencils and delete buttons are 44px touch targets. Supplier, group and SKU rules and the duplicate and spelling checks are unchanged | Sixth page in the one-page-at-a-time rollout. Same choices as D77 |
| D83 | P8, Dec 25 2026 | Log order (`log.html`) uses the same page-scoped DOG System v2 look as D77 to D82 (`<body class="ds">` and a page style block). Edit-line and remove-line buttons are 44px touch targets. The order and line checks, the save sequence and the live cost preview are unchanged | Seventh page in the one-page-at-a-time rollout. The most used staff page, so it gets its own phone check. Same choices as D77 |
| D89 | P8, Dec 25 2026 | `DESIGN.md` is replaced with the DOG System v2 rules (from the Project's `claude/design-rules.md`). The v1 teal rules are kept as `DESIGN-v1-backup.md` so the change can be reverted. Section 8 items stay provisional until Dean signs them off | Dean reviewed the v2 look on the pages and said he likes it so far. He has not signed off every section 8 item yet |
| D88 | P8, Dec 25 2026 | Scan receipt (`scan.html`) uses the same page-scoped DOG System v2 look as D77 to D87 (`<body class="ds">` and a page style block). The match-strength colours (Weak, Possible, Likely, Strong) keep their old values until Dean decides the palette, and each box still says the word. Upload, AI read, held list, line and save flow are unchanged | Last page of the one-page-at-a-time rollout. Same choices as D77 |
| D96 | P8, Dec 27 2026 | When AI reading is off, an opened receipt says so before anyone presses Read with AI. Admins get a "Turn on AI reading" link there (with a confirm that reads cost money); purchasers are told to ask an admin. Only admins can change the setting, enforced by the database |
| D95 | P8, Dec 27 2026 | Scan receipt ("From a receipt") has the "How to use" tour. With no receipt open it shows an empty example form for the form steps and removes it afterwards. `tour()` gained an optional callback that runs when it ends |
| D94 | P8, Dec 27 2026 | Log order has the "How to use" tour too, one step per field. Hidden parts (new supplier, new product, the list of added lines with an example) appear only during their step. The tour styles moved to `style.css` (`body.ds .tour-*`) so both pages share one copy |
| D93 | P8, Dec 27 2026 | "How to use" button on Order history starts a guided tour: the page dims, one real thing is outlined with an arrow and a short note, with Back, Next and Close. The engine is `tour()` in `app.js` so other pages can add their own steps later; each page styles `.tour-*` itself. A step whose element is not on screen is skipped. It only reads the page |
| D92 | P8, Dec 25 2026 | Fix for the white flash when moving between screens. `style.css` now sets the page background on `html` and turns on the browser's short fade between pages (`@view-transition`). Reduced-motion users get no fade. Changes every page at once, which is the one exception to the one-page-at-a-time rule for visuals | Dean reported the flash on screen changes. Shared CSS only; no page or feature changes. Fade is a motion effect; the v1 rules said no entrance animations, so Dean is asked to confirm |
| D91 | P8, Dec 25 2026 | The Orders tabs on `scan.html` ("From a receipt") use the same box-with-two-tabs look as D90 on `log.html`. Visual only | Completes D90 on both Orders pages. Dean asked for the tabbed box |
| D90 | P8, Dec 25 2026 | The Orders tabs ("Type it in" on `log.html`, "From a receipt" on `scan.html`) are shown as a box with two tabs (active tab marked by a red underline and bold text), not a toggle. Log order only in this PR; scan.html gets the same rules after #90 merges | Dean asked for the tabbed box. Visual only. The menu logic in `app.js` is unchanged |
| D87 | P8, Dec 25 2026 | Dashboard (`index.html`, the home page) uses the same page-scoped DOG System v2 look as D77 to D86 (`<body class="ds">` and a page style block). Charts stay hand-drawn SVG (D10); their colours come from the same tokens. Filters, KPI drill-downs, alerts, Slack buttons and the send-time picker are unchanged | Eleventh page in the one-page-at-a-time rollout. The most-used page, so check the charts on a phone. Same choices as D77 |
| D86 | P8, Dec 25 2026 | People (`people.html`, admin only) uses the same page-scoped DOG System v2 look as D77 to D85 (`<body class="ds">` and a page style block). Summary tiles, search, filters, Add and Edit form, reset password and turn on or off are unchanged. Account creation still goes through the manage-users function | Tenth page in the one-page-at-a-time rollout. Same choices as D77 |
| D85 | P8, Dec 25 2026 | Claude API (`claude-api.html`, admin only) uses the same page-scoped DOG System v2 look as D77 to D84 (`<body class="ds">` and a page style block). Switch, settings, period buttons and recent-read filters are unchanged. Nothing on the page calls the AI | Ninth page in the one-page-at-a-time rollout. Same choices as D77 |
| D84 | P8, Dec 25 2026 | Order history (`history.html`) uses the same page-scoped DOG System v2 look as D77 to D83 (`<body class="ds">` and a page style block). Edit-line and close-order buttons are 44px touch targets. Filters, export, the close-reason list and the receipt view are unchanged | Eighth page in the one-page-at-a-time rollout. Same choices as D77 |
| D97 | P9, Dec 27 2026 | One "Main app" link to the Google Apps Script main page is in the header menu on every signed-in page. The URL lives in `config.js` (`MAIN_APP_URL`) and the link is added in `app.js` `start()`, so it is not copied into each page. Same tab | Dean asked for a link back to the main app from every page. One shared place means one change if the URL changes. The address is not a secret, but the page's own access control still applies |

## 9. Testing

**Automated:** run `cd tests && npm install && npm test` (Node 18+). It exits with an error if any check fails, and GitHub Actions runs it on every pull request (P6). `tests/qa.js` (242 checks, simulated browser and fake database) passed on Nov 21 2026 (242 checks: pages, hamburger, accounts, People and Account redesign, idle sign-out, usage tracking, learning loop, Send to Slack, export, stock card, app-name link). It cannot test your real Supabase rules.

**Manual:** use the QA plan (link in section 2). Parts that matter most: Part 7 (alerts) and Part 6 (building the lead-time history). The alert logic was **verified working** on test data: T-004 arrived late (15 days vs baseline 12, 3 over) and T-005 in transit overdue, while Supplier B and a different SKU correctly produced no alert.

Note: QA parts written before Nov 20 assume the old single-page app (`#site-test-room` addresses). Site pages are now `site.html?s=test-room`.

## 10. Operations

- **Change the app (P6):** in Claude Code, `/feature <what you want>` -> it branches, plans, builds, tests and updates the docs -> push the branch, open a pull request, wait for the green QA check, merge. Live ~1 minute later; hard reload (Cmd+Shift+R). One merge ships all changed files together, which avoids the old mixed-version problem below. (Before P6: files were uploaded one by one on GitHub.) GitHub Pages can serve an old file for up to about 10 minutes, so a new `app.js` can briefly run with an old `style.css` (this is how the hamburger once appeared on a desktop). To check what is really live, open `https://<you>.github.io/<repo>/style.css` in the browser and search the text for `.hb`.
- **Add a user:** Supabase > Authentication > Users > Add user, then a `profiles` row (role, display name). Site staff also need `site_assignments` rows.
- **Change the alert grace days:** edit the one row in `app_settings`.
- **Free Supabase plan:** projects pause after one week of inactivity (shown on the pricing page you saw). Move to a paid plan before real data goes in and confirm backups.
- **Rotate a key:** Supabase > API Keys. Create a new one, update `config.js` (publishable) or the function secret (secret), delete the old one.

## 11. Known issues and not built

- Order header (number, supplier, site, date) cannot be edited; delete and re-enter.
- **Database structure is not in git.** Tables, views, functions and RLS policies exist only in Supabase, and several PROMPTS.md sections say "not yet run", so the docs cannot prove what is live. Fix: security review (supabase/SECURITY_REVIEW.md), then `supabase/schema.sql`.
- `send-alerts` Edge Function source is not in the repo (only in the Supabase dashboard, which has no version history).
- Slack alerts: manual buttons work. The AUTOMATIC daily run and the stock-level alerts need PROMPTS.md sections N, O and P run in Supabase. Email alerts are not built.
- No in-app user creation (invite from the Supabase dashboard).
- Accounts, People and the usage log are **written but need their database prompts run first** (PROMPTS.md sections I and J) and the `manage-users` Edge Function deployed.
- No self-service password reset by email (accounts use hidden addresses); a manager resets passwords on People.
- Usage tracking counts prompts and receipts only; tokens and cost need the API route (not built).
- Live updates (Supabase Realtime) are not wired; the badge refreshes on page load.
- Receipt scanning is manual copy and paste; an automatic version needs a paid Anthropic API account and an Edge Function.
- QR labels printed before the page split are invalid.
- The dashboard default range is the last 90 days.
- Browser downloads all rows for the dashboard; fine for small volumes only.

## 12. Roadmap

Updated Dec 11 2026 (P6). Slack alerts and the Account page from the old list are built.

1. **Supabase security review:** information gathering done Dec 11 2026; database fixes are in `supabase/migrations/001-006`. Findings and status in `supabase/SECURITY_REVIEW.md`. Remaining: test the site-staff 24h rule, then the code items (`send-alerts` reconcile F17-F20, `manage-users` F13-F16, Account page current-password F22, captcha F27).
2. **Database structure into git:** sanitized `supabase/schema.sql` (structure only, never data; check for staff names and usernames first), and `send-alerts` source into `supabase/functions/send-alerts/`. Compare the deployed `manage-users` with the repo copy.
3. Confirm which "not yet run" PROMPTS.md sections (I, J, K, L, N, O, P, Q, S) are actually live; record the answer in section 6.
4. Two-step verification (decision needed, see Security above).
4a. Hide costs from site staff (F1): page changes plus a restricted view.
4b. Build or retire the missing database parts J, K, N, P, Q, S3 (F31).
5. Order header editing.
6. Optional: API-based receipt scanning.

## 13. Sources (where information came from)

Honest note: most technical choices come from Claude's general knowledge of these official documents, not from copying a tutorial. Items marked "verified" were checked online during this project (Nov 20).

- Supabase JavaScript client: https://supabase.com/docs/reference/javascript (select, insert, update, delete, `count`, auth).
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security (including that blocked updates return zero rows without an error).
- Supabase Edge Functions and secrets: https://supabase.com/docs/guides/functions
- PostgreSQL error codes (23505, 23514, 23503, 23502): https://www.postgresql.org/docs/current/errcodes-appendix.html
- PostgREST resource embedding (why embedding needs a direct foreign key): PostgREST docs, "Resource Embedding".
- GitHub Pages: https://docs.github.com/en/pages
- Slack: `chat.postMessage`, bot scopes `chat:write`, `channels:read`, `groups:read`, `chat:write.public`: https://api.slack.com/methods/chat.postMessage and https://api.slack.com/scopes
- supabase-js 2.45.4 via jsDelivr (pinned): https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js
- qrcodejs 1.0.0 via cdnjs (pinned): https://cdnjs.com/libraries/qrcodejs
- XSS escaping: OWASP XSS Prevention Cheat Sheet.
- Browser features: MDN (URLSearchParams, sessionStorage, navigator.clipboard, prefers-color-scheme, input type=date).
- **Verified Nov 20:** Anthropic Console Usage and Cost pages and the separation of API billing from claude.ai plans: Anthropic support articles "Cost and usage reporting in the Claude Console" and "Why is Claude API usage billed separately from my paid Claude plan".
- **From your screens:** the "publishable keys can be safely shared publicly" note and the free-plan limits (Supabase), GitHub Pages settings, and every test result and error message quoted in the decision log.
