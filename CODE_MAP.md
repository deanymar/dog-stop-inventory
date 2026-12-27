# CODE_MAP.md - where everything is, and what to check when something breaks

Read README.md first for the big picture. Visual rules are in `DESIGN.md` (read before any look-and-feel change). Folders: website files at the top level; `tests/` (smoke tests); `supabase/functions/` (Edge Function source); `supabase/migrations/` (SQL changes, 001-006 from the Dec 2026 security review; findings in `supabase/SECURITY_REVIEW.md`); `.claude/` (Claude Code settings and commands); `.github/workflows/` (CI). Every code file also starts with a comment block explaining its purpose, the decisions behind it, and where the information came from. Search a function name here, then open that file.

Phases and dates are approximate: P1 ~Nov 16-17 2026, P2 ~Nov 17, P3 ~Nov 17-19, P4 ~Nov 19-20.

## 1. Web address -> file

| Address (after `https://deanymar.github.io/dog-stop-inventory/`) | File | Main function |
|---|---|---|
| `index.html` or `/` | `index.html` | `dash()`, `draw()`. Page-scoped DOG System v2 look (`body.ds`, D87) |
| `log.html` | `log.html` | `logPage()` |
| `scan.html` | `scan.html` | `scanPage()`, `review()`. Page-scoped DOG System v2 look (`body.ds`, D88) |
| `history.html` | `history.html` | `historyPage()` |
| `tasks.html` | `tasks.html` | `tasksPage()` |
| `request.html` | `request.html` | `requestPage()` (Request supplies, P6) |
| `sites.html` | `sites.html` | `sitesPage()` |
| `setup.html` | `setup.html` | `setupPage()` |
| `site.html?s=<site_code>` (QR code target) | `site.html` | `sitePage(code)` |
| `account.html` | `account.html` | `accountPage()` |
| `people.html` (admin only) | `people.html` | `peoplePage()`, `fn()`, Business settings card. Page-scoped DOG System v2 look (`body.ds`, D86) |

Every page file has the same skeleton: `<main id="app">` (the page draws itself here), `<div id="msg">` (green/red bar), then scripts in this order: supabase-js, (qrcodejs on sites only), `config.js`, `app.js`, the page's own script ending in `start("<page>", <function>)`.

## 2. Responsibilities

| Concern | Where |
|---|---|
| Supabase URL and key | `config.js` |
| Top bar, menu links, hamburger (phones), Tasks badge, profile menu | `app.js` (injected HTML at the top; `closeNav`, `#hb` handler, `fitNav()`; `NAV` list; `start()`) and the `header.compact` rules in `style.css` |
| Main app link (Apps Script page) | `config.js` `MAIN_APP_URL`; added at the end of the menu in `app.js` `start()` for every role |
| Lead-time alert messages and repeat reminders (every 3 days until closed) | `supabase/functions/send-alerts/index.ts` (`buildMessage`, `REMINDER_DAYS`); schedule in `supabase/cron/send_alerts_hourly.sql`; alert statuses in table `alert_status_lkp` (migration 009) |
| Admin send time picker (top of the alerts card), alerts table, Send to Slack buttons | `index.html`: `draw()` alerts card template, `sendTimeLoad()`, `sendTimeSave()`; `sendHour` caches the saved hour and `hourOptions()` builds the choices (disabled until loaded) |
| Hand-drawn line charts (Spend, Order units): label placement and edges | `index.html`: `line()` (`an()` anchors the first and last label inside the chart) |
| Close an order with a reason (trash can on order history) | `history.html`: `bindClose()`, the `CR` reasons list, Closed status, the "Closed because" group in the status filter (`usedR`, built from the whole reasons list); `app.js`: `askChoice()` (dropdown popup); database `close_reason_lkp`, `orders.close_reason_id` (no text column), `close_order(order id, reason id)` (migrations 013 and 014) |
| Second tile row (spend, units, avg cost vs all SKUs, open alerts) follows the SKU filter | `index.html`: `totalsTiles()` (called from `draw()`) |
| Product group filter on the dashboard (narrows SKU list; filters all figures to that group's SKUs) | `index.html`: `draw()` (`inGroup`, `keep()`, `groupOrders`), change handler for `#fg` in `dash()` |
| KPI tiles follow the SKU filter (line counts, small all-SKU number) | `index.html`: `lineStates()`, `kpiGroups(all,f,t,sku,lns)`, `kpiTiles()`, `kpiDrill()`; database view `v_order_line_state` (migration 012) |
| What day "today" is (business timezone), date maths, usage-by-day bounds | `app.js`: `BIZ_TZ`, `today()`, `dayIn()`, `addDays()`, `dayDiff()`, `startOfDay()`, `endOfDay()`, `bizTz()` (read in `loadData()`); database setting `app_settings.business_timezone` (migration 011) |
| Admin Business timezone picker (People page, Business settings card) | `app.js`: `bizTzSave()`, `TZ_CHOICES`, `tzOptions()`, `tzName()`; card markup in `people.html` `peoplePage()`; database `set_business_timezone()` and `get_business_timezone()` |
| Dashboard filter bar: SKU, quick 30 / 60 / 90 day buttons, From and To dates with limits | `index.html`: `dash()` (buttons `.rb`, boxes `#ff` `#ft`, Apply `#go`); `.rng` in `style.css` |
| Admin Claude API page: AI switch, budget, daily limit, models, retry rule, month spend | `claude-api.html` (`loadAi()`, `claudePage()`, `setSwitch()`, `saveSettings()`); admin-only gate in `app.js` `start()`; menu link in `NAV`. Reads `app_settings`, `receipts` (held count), `receipt_reads` (spend). Calls no AI. Page-scoped DOG System v2 look (`body.ds`, D85) |
| Signed-in check, role gate, loading dropdown lists | `app.js`: `start()`, `loadData()`, `login()` |
| Idle sign-out | `app.js`: `lastActive`, `idleExpired()`, the 30-second `setInterval`; limit in `config.js` `IDLE_MINUTES` |
| People page helpers (relative dates, tenure, initials) | `app.js`: `ago()`, `tenure()`, `ini()` |
| Creating logins, resetting passwords, turning accounts off (server side) | `supabase/functions/manage-users/index.ts`, called from `people.html` `fn()` |
| Username sign-in | `app.js`: `toEmail()`, `login()`; domain in `config.js` `AUTH_DOMAIN` |
| Turned-off accounts, role gate, admin-only People | `app.js`: `start()` |
| Last sign-in stamp | database function `record_login()` called from `login()` |
| Receipt matching memory and correction log | `scan.html`: `pick()`, `review()` and the "LEARNING WRITES" block in the Save handler |
| "How to use" guided tour (Order history, Log order, Scan receipt `scanTour()`) | `app.js` `tour()` (overlay, outline, arrow, keys); step texts in the `#htu` handler of `history.html` and `log.html`; `.tour-*` in `style.css`; D93-D95 |
| AI-reading-off notice and admin "Turn on" link on a receipt | `scan.html` `review()` (AI SWITCH block); the main switch stays on `claude-api.html` `setSwitch()`; D96 |
| Export to Excel | `history.html`: `exportRows()`, `toCSV()`, `saveBlob()`, the `#hx` handler |
| Stock running low card | `index.html`: `stockCard()` (reads view `v_stock_levels`) |
| Send to Slack buttons | `index.html`: `slack()`; Edge Function `send-alerts` |
| AI usage counting | `app.js`: `logUse()`; called by `scan.html`; shown by `index.html` `usageCard()` |
| Order number capitals and spaces (saved in capitals, unique per supplier) | `log.html`: the save handler (`.toUpperCase()`); database index `orders_number_upper_supplier_uq` (migration 015) |
| Line checks on Add line (negative costs refused; confirmation for big or cheap lines) | `log.html` `#al` handler (async); D64 |
| Task supplier and order date (optional fields on Add task; pre-fill on Log order) | `tasks.html` Add task (`tsu`, `tod`) and insert; `log.html` `logPage()` task block; database columns from migration 016; D63 |
| Order number on one line in Order history (8 characters, full number on hover and in the opened row) | `history.html` `oneLine()` and the order row; `.onum` in `style.css`; D62 |
| Order date rules (today default, no future dates) | `log.html` order date input (`max`) and the save handler (`const od`); D61 |
| Add-new SKU shown to admins only (Log order, Scan receipt, Setup) | `log.html` `rs()`, `scan.html` SKU select, `setup.html` SKU form (`role` global from app.js); D60 |
| Plain-English errors | `app.js`: `nice()` |
| Reads vs plain writes | `app.js`: `Q()` (returns rows) and `W()` (true/false) |
| Update/delete that must change a row | `app.js`: `D()` |
| Every trash button | `app.js`: `bindDel()`, pre-checks in `USE`; deleting a site with data: `cascadeSite()` |
| Confirmation window | `app.js`: `ask()` |
| Confirmation window with a typed field (temporary password on Reset) | `app.js`: `askText()` (returns the text, `""` if empty, `null` on Cancel/Escape) |
| Enter key rule, Escape, profile menu toggle | `app.js` (listeners near `bindDel`) |
| Chart hover box | `app.js` (`tip`, `tt`); points marked `data-t` in `index.html` `line()` |
| QR address format | `app.js`: `sitePath()`; images made in `sites.html` |
| Colours, layout, print rules | `style.css` (`:root` variables first) |
| Alert logic | **Database view `v_lead_time_alerts`** (not in the browser); displayed by `index.html` `draw()` |
| Stock on hand | `site.html` `sitePage()` (computed in the browser) |
| Cost calculation | Database generated columns on `order_lines` (`landed_unit_cost`, `line_spend`); previews in `log.html` (exact decimal helpers `dec`, `two`, `calc`, D59) and `scan.html` |

## 3. Which page touches which table

| Page | Reads | Writes or deletes |
|---|---|---|
| `app.js` (all pages) | `profiles` (role, name), `sites`, `skus`, `suppliers`, `pending_tasks` (badge count); row counts for delete pre-checks | deletes through `bindDel` |
| `index.html` | `orders` (+ `order_lines`), `usage_events`, view `v_lead_time_alerts`, `ai_usage_log` (admins) | none |
| `log.html` | lists from app.js | `orders`, `order_lines`; inline add to `suppliers`, `skus`; `pending_tasks` (mark done) |
| `scan.html` | lists from app.js; `item_aliases` (learned matches) | `suppliers`, `skus`, `orders`, `order_lines`, `inventory_records`, `receipts`, `item_aliases`, `ai_usage_log` (counts) |
| `history.html` | `orders` (+ `order_lines`), `inventory_records`; export builds a file in the browser | `order_lines` (edit); deletes order, its lines and deliveries |
| `tasks.html` | `pending_tasks`, `supply_requests`, `supply_request_lines` (shown on supply request tasks) | `pending_tasks` (add, delete, Claim on a supply request) |
| `request.html` | `sites`, `skus` (lists) | none directly; RPC `create_supply_request` writes `supply_requests`, `supply_request_lines` and `pending_tasks` (P6) |
| `claude-api.html` | `app_settings`, `receipts` (count), `receipt_reads` (cost sum) | `app_settings` (admin only, RLS) |
| `sites.html` | `sites` | `sites` (add, delete) |
| `setup.html` | lists | `suppliers`, `skus` (add, edit inline including group, delete), `product_group` (add, rename) |
| `site.html` | `orders` (+ `order_lines`), `inventory_records`, `usage_events` | `usage_events` (add, delete), `inventory_records` (add, edit, delete) |
| `account.html` | `S.me` (profile loaded by app.js) | your password only (Supabase Auth; sends `current_password` too, F22) |
| `people.html` | `profiles`, `site_assignments` | `profiles` (edit), `site_assignments`; Edge Function `manage-users` (create, reset_password, set_active) |

## 4. Data flows (follow these when debugging)

**Sign in and start.** Page loads -> `config.js` -> `app.js` injects the top bar and creates `sb` -> page script calls `start(name, fn)` -> `getSession()` (no session: `login()`) -> read `profiles` (role) -> if `site_staff` and not an allowed page: redirect to `sites.html` -> build menu -> `loadData()` -> `badge()` -> `fn()` draws the page.

**Save an order (`log.html`).** Validate -> disable Save -> insert `orders` (`order_number`, `supplier_id`, `site_id`, `order_date`) -> insert `order_lines` (if this fails, delete the order) -> if it came from a task: update `pending_tasks` to done, clear `sessionStorage "task"` -> stay on page (or go to `tasks.html` if started from a task).

**Task -> order.** `tasks.html` stores the task JSON in `sessionStorage.task` and opens `log.html`; `logPage()` reads it back and removes it at once (D58). (Pages cannot share JavaScript variables.)

**Delete anything.** Trash button (`class xdel`, data-k/i/n/x) -> `bindDel()` -> `USE[k]` counts what uses it -> in use: info popup and stop (SITES instead offer "Delete site and its data", which runs `cascadeSite()`) -> otherwise `ask()` -> delete (orders: deliveries, lines, then order) -> `D()` checks a row really went -> green bar -> `refresh()`.

**QR scan.** Camera opens `.../site.html?s=<site_code>` -> sign in (if needed) -> `sitePage(code)`: find the site in `S.sites`, load that site's orders, then deliveries by order ids, then usage -> stock = deliveries - usage.

**Receive a delivery.** Choose an order line, date, quantity -> browser checks date >= order date -> insert `inventory_records` -> database trigger repeats the check as a backstop.

**Receipt (`scan.html`).** Copy prompt -> paste into claude.ai with the receipt -> paste the JSON reply -> `JSON.parse` of the text between the first `{` and last `}` -> `review()` shows editable matches -> Save: supplier, new SKUs, merged lines, spread shipping/tax/fees, order, lines, deliveries.

## 5. Plain-English error dictionary (`nice()` in app.js)

| Database code | Meaning | Message shown |
|---|---|---|
| 23505 | duplicate (unique rule) | the call's `dup` text, e.g. "TEST-1 was already added." |
| 23514 | check rule failed | the call's `chk` text, or "That value is not allowed (rule: name)". A custom message raised by a trigger is shown as written |
| 23503 | linked record | the call's `fk` text, or a generic "linked to something" message |
| 23502 | required field empty | "A required box was left empty." |
| permission / row-level security text | blocked by security | "You do not have permission to do that." |
| anything else | - | the database's own message |
| 0 rows changed by `D()` | silently blocked | "Nothing was deleted/changed. You may not have permission..." |

## 6. If something breaks, look here

| Symptom | Most likely cause | Where to look |
|---|---|---|
| Blank page or "supabase is not defined" | CDN script blocked or `config.js` wrong or missing | page `<script>` tags, `config.js` |
| Sign-in works but menu is wrong or dropdowns are empty | Missing Row Level Security read policy, or no `profiles` row for the user | Supabase policies; `start()` in app.js |
| Red bar "column ... does not exist" | The app asks for a column name the database does not have (it happened with `recorded_at`; the column is `created_at`) | the query named in the page; Table Editor |
| "Could not find a relationship between X and Y" | Embedded query needs a direct foreign key that was removed (composite key change) | fetch separately like `history.html`/`site.html` do |
| `relation "public.Orders" does not exist` when saving a delivery | A trigger/function still uses an old table name | PROMPTS.md section D |
| Green bar never appears after an add | An insert was run with `Q` without `.select()` | use `W()` (see comments on `Q`/`W`) |
| "Nothing was deleted" | Delete policy missing for your role | Supabase policies |
| No alerts when you expect them | Fewer than 3 arrived orders for that SKU **and supplier**; views old or wrong | Order history (check lead times); `v_lead_time_alerts`; PROMPTS.md section E |
| Alerts table shows odd columns | It prints whatever the view returns | `draw()` in `index.html` (hides names ending `_id`, rounds numbers) |
| Site will not delete | It is used by orders/usage/tasks; the popup lists them; "Delete site and its data" runs `cascadeSite()`. If it still fails, a delete policy is missing | `bindDel()`, `cascadeSite()` in app.js |
| Duplicate deliveries | Double click before the Save button disabled; or two saves | site.html "Recent deliveries" (edit/delete) |
| QR code opens a 404 | Repo or file names changed; label printed from the old version | `sitePath()` in app.js, Pages settings |
| Dashboard shows $0 | Date range excludes the orders (default last 90 days) | the From/To boxes |
| Date error on delivery | Arrival before order date (browser and trigger both check) | `sitePage()` and the trigger |
| Hamburger shows on a desktop | Your window is narrower than the links need (browser zoom counts), OR an old `style.css` is being served with a new `app.js`. Try zooming out (Cmd and minus) or widening the window; if links then fit but the button stays, open `/style.css` on your site and search for `header.compact` | `fitNav()` in `app.js`; `header.compact` rules in `style.css` |
| App name looks like a plain blue link | Old `style.css` served | open `/style.css`, search for `header .brand`; upload it; hard reload |
| Everything fine locally, old version live | GitHub Pages cache | wait 1-2 minutes, hard reload (Cmd+Shift+R) |
| Cannot sign in with a new username | Hidden address rejected by Supabase, or wrong `AUTH_DOMAIN`, or the account is turned off | `config.js`, People page |
| Add person says "manage-users ... is an older, profile-only version" or "user_id must be a valid UUID" | The deployed function is not the hand-written one | deploy `supabase/functions/manage-users/index.ts` (README: Deploy manage-users) |
| Add person says "Admins only" | The signed-in user is not an active admin in `profiles` | profiles row for that user |
| Add person says Supabase refused the hidden sign-in address | `AUTH_DOMAIN` is not accepted | `config.js` |
| People opens with a banner or says `column profiles.last_name does not exist` | The database upgrade (PROMPTS.md I1) has not been run | people.html (`needsDb` banner); PROMPTS.md I1 |
| Signed out unexpectedly after a while | Idle sign-out (default 60 min) | `IDLE_MINUTES` in config.js |
| People shows nothing / create fails | `manage-users` not deployed, or the database prompts (PROMPTS.md I) not run | Edge Functions page; `fn()` in people.html |
| Scan page does not remember choices | `item_aliases` / `supplier_aliases` tables not created (PROMPTS.md K), or the supplier on the receipt changed | `pick()` in scan.html |
| Send to Slack says failed | `send-alerts` not deployed, token secret missing, bot not in channel; the red bar or popup shows Slack's reason | `slack()` in index.html; PROMPTS.md G and L |
| Stock card missing or empty | view `v_stock_levels` not created (PROMPTS.md N), or nothing is at the first level yet | `stockCard()` in index.html |
| Export button does nothing | pop-up/download blocked by the browser; if no .xlsx the library did not load and a .csv is saved instead | `#hx` handler in history.html |
| Usage card missing | `ai_usage_log` table not created (PROMPTS.md J), or you are not an admin | `usageCard()` in index.html |
| Supabase says paused | Free plan pauses after a week idle | Supabase dashboard > Restore |

## 7. Element ids and classes you will meet (selected)

`#app` page content - `#msg` message bar - `#nav` menu - `#badge`/`#n` Tasks badge - `#hb` hamburger button (phones) - `#pfb`/`#pmenu` profile button and menu - `.xdel` any delete button - `.del` remove a not-yet-saved line - `.ed` / `.ed2` / `.edv` edit buttons (history line / new line / delivery) - `[data-enter]` which button Enter should click - `[data-t]` hover tooltip text - `#sv` Save order (log) - `#sv2` Save order (scan) - `#al` Add line - `#nsa`/`#nka` inline add supplier/SKU - `#hq #hs #hst #hrs` history search, supplier, status, reset.

## 8. Function index (generated Nov 30 2026; line numbers move when code changes)

| File | Line | Name | Kind |
|---|---|---|---|
| `app.js` | 37 | `sb` | value/arrow function |
| `app.js` | 43 | `S` | value/arrow function |
| `app.js` | 48 | `today` | value/arrow function |
| `app.js` | 53 | `opt` | value/arrow function |
| `app.js` | 57 | `skuName` | value/arrow function |
| `app.js` | 61 | `I` | value/arrow function |
| `app.js` | 67 | `tip` | value/arrow function |
| `app.js` | 68 | `tt` | value/arrow function |
| `app.js` | 76 | `D()` | function |
| `app.js` | 81 | `cnt` | value/arrow function |
| `app.js` | 87 | `USE` | value/arrow function |
| `app.js` | 95 | `bindDel()` | function |
| `app.js` | 116 | `lastActive` | value/arrow function |
| `app.js` | 118 | `idleExpired()` | function |
| `app.js` | 126 | `ago()` | function |
| `app.js` | 127 | `tenure()` | function |
| `app.js` | 128 | `ini()` | function |
| `app.js` | 138 | `logUse()` | function |
| `app.js` | 150 | `cascadeSite()` | function |
| `app.js` | 176 | `closeNav` | value/arrow function |
| `app.js` | 187 | `fitNav()` | function |
| `app.js` | 216 | `msg()` | function |
| `app.js` | 225 | `nice()` | function |
| `app.js` | 237 | `Q()` | function |
| `app.js` | 242 | `W()` | function |
| `app.js` | 249 | `UNITS` | value/arrow function |
| `app.js` | 254 | `EDIT` | value/arrow function |
| `app.js` | 255 | `TRASH` | value/arrow function |
| `app.js` | 261 | `sitePath()` | function |
| `app.js` | 269 | `ask()` | function |
| `app.js` | 287 | `askText()` | function |
| `app.js` | 304 | `loadData()` | function |
| `app.js` | 311 | `PAGE` | value/arrow function |
| `app.js` | 315 | `refresh()` | function |
| `app.js` | 319 | `badge()` | function |
| `app.js` | 331 | `toEmail()` | function |
| `app.js` | 332 | `login()` | function |
| `app.js` | 347 | `NAV` | value/arrow function |
| `app.js` | 353 | `start()` | function |
| `app.js` | 399 | `tour()` | function (D93) |
| `index.html` | 28 | `dash()` | function |
| `index.html` | 38 | `line()` | function |
| `index.html` | 49 | `draw()` | function |
| `index.html` | 94 | `stockCard()` | function |
| `index.html` | 110 | `slack()` | function |
| `index.html` | 129 | `usageCard()` | function |
| `log.html` | 31 | `logPage()` | function. Page-scoped DOG System v2 look (`body.ds`, D83) |
| `scan.html` | 28 | `SCHEMA` | value/arrow function |
| `scan.html` | 34 | `rpt` | value/arrow function |
| `scan.html` | 40 | `scanPage()` | function |
| `scan.html` | 73 | `review()` | function |
| `scan.html` | 36 | `todayCentral()` | value/arrow function (D70) |
| `scan.html` | 38 | `setTaskDate()` | function (D70) |
| `history.html` | 29 | `historyPage()` | function. Page-scoped DOG System v2 look (`body.ds`, D84) |
| `tasks.html` | 29 | `tasksPage()` | function. Page-scoped DOG System v2 look (`body.ds`, D79) |
| `request.html` | 31 | `requestPage()` | function (P6, Dec 25 2026). Page-scoped DOG System v2 look (`body.ds`, D77) |
| `sites.html` | 31 | `sitesPage()` | function. Page-scoped DOG System v2 look (`body.ds`, D78) |
| `setup.html` | 30 | `setupPage()` | function. Page-scoped DOG System v2 look (`body.ds`, D82) |
| `site.html` | 30 | `sitePage()` | function. Page-scoped DOG System v2 look (`body.ds`, D81) |
| `account.html` | 35 | `accountPage()` | function. Page-scoped DOG System v2 look (`body.ds`, D80) |
| `people.html` | 37 | `ACC` | value/arrow function |
| `people.html` | 38 | `ACCHELP` | value/arrow function |
| `people.html` | 39 | `KEY` | value/arrow function |
| `people.html` | 40 | `EDITING` | value/arrow function |
| `people.html` | 44 | `tempPw` | value/arrow function |
| `people.html` | 46 | `chosenPw` | value/arrow function |
| `people.html` | 47 | `pname` | value/arrow function |
| `people.html` | 49 | `fn()` | function |
| `people.html` | 69 | `checkSetup()` | function |
| `people.html` | 89 | `peoplePage()` | function |

(Regenerate by searching each file for lines starting with `function`, `async function`, `const` or `let`.)
