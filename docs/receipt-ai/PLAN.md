<!--
  WHAT: Design and build plan for the AI receipt scanner (scan.html upload + Slack intake).
  WHY:  One source of truth for how receipts are read, stored, matched and learned from. Read this before any receipt-AI work.
  SOURCE: Planning chats with Dean, Dec 15-16 2026 [P7, Dec 2026]. Iteration notes (prompt versions, test runs, hints) live in PROMPT_LOG.md next to this file.
-->

# Receipt AI: design and build plan (v2, Dec 16 2026)

Status: PLAN ONLY. Nothing is built. Dean approves each phase, and every database or function change, before it runs.
Changes to this plan: edit this file in a `docs/` PR. Day-to-day tuning (prompt versions, test results, supplier hints) goes in `PROMPT_LOG.md`, not here.

---

## 0. The idea in one paragraph

The AI does ONE narrow job: copy what is printed on the receipt into a fixed form. It does not pick SKUs, guess suppliers or do maths. The app does the rest with rules and memory that live in our database: it checks the arithmetic, matches each line to a SKU from what we have approved before, and shows Dean a review screen. Every approval is saved as the correct answer. That record is how the system "learns": it builds item memory (no AI needed next time), gives the AI one worked example from the same supplier, and becomes a test set we re-run whenever we change the prompt or model. The model itself never changes; the system around it gets better.

Why this split: a model is good at reading messy text and bad at knowing our private SKU list. Our database is perfect at remembering "this line = SKU 42" and free to query. Keeping matching out of the AI makes it cheaper (smaller prompt), more accurate (no invented SKUs) and testable.

---

## 1. Research summary (Dec 15)
- Receipt apps (Expensify, Dext, Veryfi) all use capture → extract → human review → save. Expensify says plain OCR is right about 85% of the time; the review and matching steps are where the quality comes from.
- Common failure: a discounted item read twice, so the total is wrong. Fix: always extract the printed totals and check the lines add up.
- Slack sends a `file_shared` event when a file is posted; the bot then fetches the file.
- Google Document AI form parsing is about 3 cents a page. A small Claude model is cheaper per receipt (see section 6).

## 2. Decisions so far (Dean, Dec 16)
1. Test budget $10 of API credits (bought in the developer console, not claude.ai). Credits last 12 months.
2. Card: store last 4 digits only.
3. Keep receipt images so they can be pulled up later.
4. Slack: start with the current test channel; channel list lives in the database and is editable from the admin page later.
5. Admin page gets a "Claude" tab: cost per receipt, who sent it, Slack or upload, input type (phone photo, PNG, JPG, PDF), and cost comparison between those groups.
6. Pass/fail on every receipt, so accuracy can be tracked.

## 3. Open decisions (need Dean before the phase that uses them)
| # | Question | Recommendation | Needed by |
|---|---|---|---|
| A | Amazon marketplace: is the supplier Amazon or the seller (Ten West)? | **Supplier = Amazon, seller saved in its own field.** Lead times come from Amazon's shipping, and sellers change; keying on seller would split item memory and lead-time history. | Phase 2 |
| B | Cents left over when shipping/tax/fees are spread across lines | Give the leftover cent(s) to the largest line so the order total matches the receipt exactly. | Phase 2 |
| C | Task with no supplier: silent first-supplier default | Remove the default; make the user choose. | Phase 2 |
| D | Monthly cap after testing | $5/month to start; raise if usage justifies it. | Phase 5 |
| E | Daily scan limit per user | 30 a day. | Phase 3 |
| F | Who may approve receipts | admin and purchaser; site_staff may upload but not approve. | Phase 1 |

---

## 4. How a receipt flows

1. **Capture.** Upload (photo, PNG, JPG, PDF) on scan.html, or post in the Slack receipt channel.
2. **Prepare (free).** Browser converts and shrinks the image (details in 5.2). Computes a fingerprint (SHA-256) of the file. Same fingerprint seen before → open the earlier result, no paid call.
3. **Store.** Original file and the shrunk copy go to a private storage bucket. A `receipts` row is created with status `pending`.
4. **Read (paid, once).** Edge Function `read-receipt` checks budget and limits, sends the shrunk image to the cheap model with the fixed form, gets the filled form back.
5. **Check (free).** Function runs the arithmetic and sanity checks (5.4). If checks fail badly, ONE retry with the stronger model (setting, on by default).
6. **Match (free).** App matches supplier and each line to SKUs using memory (section 7).
7. **Review.** Dean sees the form, the image side by side, warnings in plain words, and match suggestions. Fix anything, then Save. Or Reject (unreadable / not a receipt).
8. **Learn (free).** On save: the corrected form is stored as the right answer, the differences from the AI's version are recorded, item and supplier memory are updated, the scan is marked pass or fail automatically.

---

## 5. Reading the receipt (the AI part)

### 5.1 Model choice
- Default: the cheapest current model that passes our test set. Start with **Claude Haiku 5.5** (`claude-haiku-5-5`).
- Escalation: if the checks in 5.4 fail, retry once with **Claude Sonnet 5.5** (`claude-sonnet-5-5`). Both calls are logged and costed.
- Model names live in `app_settings`, not in code, so we can switch without a deploy.
- Every scan records model and prompt version, so the Claude tab can compare them.

### 5.2 Image preparation (biggest cost lever)
- Claude charges images by size: roughly width × height ÷ 750 tokens. Anthropic's docs say images bigger than about 1,568 px on the long edge get shrunk anyway, so sending bigger only costs upload time.
- Browser shrinks to 1,568 px long edge, JPEG quality ~0.85, plain canvas (no new library). A phone screenshot like the Amazon example becomes about 720 × 1,568 ≈ 1,500 tokens.
- Very tall screenshots (long Amazon pages): crop off blank space at the bottom before shrinking; if still taller than 2:1 after cropping, split into two images in one request so text stays readable.
- iPhone HEIC: Safari can draw it to canvas and export JPEG. Other browsers: ask the user to pick JPG/PNG/PDF.
- PDFs: send as a PDF document block (Claude reads PDFs directly). Only the first 2 pages. Reject files over 10 MB before upload.
- Slack images: use Slack's own smaller preview of the file when available instead of resizing in the function (verify which preview sizes Slack gives for our files in Phase 7).

### 5.3 The request
- **Forced structured output.** Use the API's tool feature: define one tool `record_receipt` with a JSON schema and force the model to call it. The answer is then always valid JSON in our exact shape. This replaces "reply with ONLY JSON" and the curly-bracket slicing in today's scan.html.
- **System prompt (fixed, versioned, cached).** Short rules, kept the same across all calls so prompt caching can cut its cost when it is long enough to qualify. The live text and its version history are in `PROMPT_LOG.md`. Rules it must contain:
  - Copy text exactly as printed. Do not fix spelling, shorten or translate item names.
  - Numbers exactly as printed. If you cannot read a value, use null and add a note. Never guess a price.
  - Unit price = price for ONE unit before tax. If only a line total is printed, give the line total and set unit_price null.
  - Discounts and "free shipping" are separate lines, as negative amounts. Never subtract them from item prices yourself.
  - Copy the printed subtotal, shipping, tax and total exactly, even if they disagree with the items.
  - Marketplace receipts: `store` is the website (Amazon), `seller` is the "Sold by" name.
  - Card: last 4 digits only. Never output names, addresses or full card numbers.
  - Give a confidence of high, medium or low for the whole receipt and for any field you were unsure of.
- **Per-supplier example (optional, small).** If this supplier has an approved receipt already, include its corrected form as TEXT (not the image) as an example. About 300 tokens. Skipped for unknown suppliers. Supplier is unknown before reading, so this only applies on the retry, or when the user picked the supplier before upload (scan page offers an optional supplier dropdown; Slack never has one).
- **Supplier hints (optional, tiny).** One or two plain sentences per supplier learned from corrections, e.g. "Chewy receipts list Autoship discounts under each item." Stored in a table, added to the prompt only for that supplier.
- **Max output tokens** about 1,500. Temperature 0.

### 5.4 The form the AI fills (schema v1)
Receipt level: `store`, `seller`, `order_number`, `order_date`, `ship_date`, `card_last4`, `currency`, `subtotal`, `shipping`, `shipping_discount`, `tax`, `other_fees`, `discount_total`, `total`, `confidence`, `notes`.
Each line: `description` (exact), `item_code` (SKU, ASIN, UPC if printed, else null), `quantity`, `unit_price`, `line_total`, `line_discount`, `confidence`.

Checks the function runs (all free, plain code):
1. Lines: quantity × unit price ≈ line total (within 1 cent).
2. Sum of line totals − discounts ≈ printed subtotal.
3. Subtotal + shipping − shipping discount + tax + fees ≈ printed total.
4. Date is real and not in the future (Central time).
5. No negative quantities; prices within 0 to 10,000.
6. card_last4 is 4 digits or null.
Any failed check → warning shown on review in plain words; checks 2 or 3 failing → escalation retry.

Example, Dean's Amazon receipt: lines 2 × $55.09 = $110.18 = subtotal; shipping 2.99 − 2.99 free = 0; tax 9.08; total 119.26. All checks pass. store = Amazon, seller = Ten West, card_last4 = 1351, no item code.

---

## 6. Cost (estimates; confirm current prices on the pricing page before Phase 3)
Per scan, one image: ~1,500 image tokens + ~800 prompt tokens in, ~400 tokens out.
- Formula stored in code: cost = input_tokens × input_price + output_tokens × output_price (+ cache read/write prices). Prices per model live in a small `ai_prices` table so the Claude tab stays right when prices change.
- At a Haiku-class price of about $1 in / $5 out per million tokens: ~$0.004 per scan. $10 ≈ 2,500 scans.
- A retry on a Sonnet-class model adds roughly 3× that. If retries happen on 1 in 10 scans, the average stays under a cent.
- Re-running the test set: use the API's batch mode (half price, results within hours, fine for tests).
- The token counts come back from the API on every call; we store the real numbers, never estimates.

Cost guards (all on from day one):
1. Spend limit in the developer console (Dean).
2. Monthly budget in `app_settings`; the function refuses when this month's logged cost reaches it and says so on screen.
3. Per-user daily limit.
4. Fingerprint check: the same file is never paid for twice.
5. Image shrinking (5.2) and the output cap (5.3).
6. `ai_enabled` switch in `app_settings` to turn all calls off instantly. Copy-paste route stays as the fallback.

---

## 7. Matching and learning (the app part, free per scan)

### 7.1 Supplier matching, in order
1. Exact match on a saved supplier alias (normalized: lowercase, no punctuation, spaces collapsed).
2. Exact match on a supplier name.
3. Close match (Postgres `pg_trgm` similarity) → shown as a suggestion, never auto-picked.
4. Otherwise "+ New supplier", name pre-filled.

### 7.2 Line → SKU matching, in order
1. Item code printed and already linked to a SKU for this supplier → match.
2. Exact normalized description saved as an alias for this supplier → match. **This is what stops duplicate SKUs:** the second time "RESCue Disinfection Concentrate - Vet Offices..." arrives from Amazon, it is already known.
3. Close match (`pg_trgm`) against this supplier's aliases and all SKU descriptions → top 3 suggestions with the similarity shown. User picks.
4. Otherwise "+ New SKU". Before creating, the app shows any existing SKU with a similar name across all suppliers ("Did you mean RES-1GAL?"), so the user is pushed to reuse.
Long Amazon titles: normalize, then key on the first ~80 characters, because Amazon titles get edited over time.

### 7.3 What is saved on every approval
- The AI's form exactly as returned, and the final corrected form.
- A list of changed fields (field, AI value, final value).
- Pass = zero changed fields. Fail = one or more. Reject = unreadable / not a receipt. Computed, so Dean does not press a separate pass/fail button; the review screen shows "Accepted as read" or "3 fixes" so it is visible.
- Item aliases and supplier aliases (7.1, 7.2).
- Field-level accuracy: per field type, how often the AI got it right. Tells us WHERE it fails (dates? quantities? discounts?) so prompt changes are targeted.

### 7.4 Turning corrections into better reads
- **Supplier hints:** when the same field is fixed the same way 2+ times for one supplier, the Claude tab shows it ("Chewy: quantity corrected 3 times"). Dean (or Claude in a chat) writes a one-line hint for that supplier. Hints are reviewed by a person, never written automatically, so a bad correction can't poison every future read. Every hint added is also noted in `PROMPT_LOG.md`.
- **Prompt changes:** only through a new prompt version, tested on the test set first (7.5), recorded in `PROMPT_LOG.md`.
- **Model changes:** same rule.

### 7.5 Test set (how we know it is getting better)
- Every approved receipt is automatically a test case: image + correct answer.
- When the prompt or model changes, re-run all test cases in batch mode and compare field-level accuracy, old vs new. Ship only if it is at least as good. Results go in `PROMPT_LOG.md`.
- With few real receipts, build the set like this (cheap):
  1. Dean's Amazon order history: past invoices download as PDFs for free. 15 to 20 past Dog Stop orders gives a real set without buying anything.
  2. The same receipt in several forms: screenshot, PDF, straight phone photo, angled/blurry phone photo, photo of a screen.
  3. Paper receipts from store runs as they happen.
- Goal: 20 test receipts before Slack is turned on.
- Test images are NOT committed to the repo (personal data). They live in the private storage bucket.

---

## 8. Data model (proposed; plain words before each migration)

Live database check (Dec 16): migrations applied up to 016. The tables today's scan.html writes to (`receipt_scans`, `item_aliases`, `supplier_aliases`, `ai_usage_log`) do NOT exist; the writes fail silently. That is why item memory has never worked. v2 replaces them with the tables below and updates scan.html to match.

| Table | One row per | Key columns |
|---|---|---|
| `receipts` | uploaded document | id, file_hash (unique), storage_path_original, storage_path_ai, mime_type, input_type (photo, screenshot, png, jpg, pdf), source (upload, slack, paste), sender (user id), slack_channel_id, slack_ts, status (pending, approved, rejected), order_id, store, seller, card_last4, created_at |
| `receipt_reads` | AI call | id, receipt_id, model, prompt_version, is_retry, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost_usd, latency_ms, raw_output (json), checks (json), error, created_at |
| `receipt_reviews` | approval or rejection | id, receipt_id, read_id, final_output (json), changes (json list), change_count, result (pass, fail, reject), reviewed_by, reviewed_at |
| `item_aliases` | supplier + normalized description or code | supplier_id, alias, sku_id, times_used, last_used_at; unique (supplier_id, alias) |
| `supplier_aliases` | name variant | alias (unique), supplier_id |
| `supplier_hints` | prompt hint | supplier_id, hint_text, is_active, created_by |
| `receipt_channels` | allowed Slack channel | channel_id, label, is_active |
| `ai_prices` | model price | model, input_per_mtok, output_per_mtok, cache_read_per_mtok, cache_write_per_mtok, effective_from |
| `app_settings` (+cols) | — | ai_enabled, ai_model_default, ai_model_retry, ai_retry_on_fail, ai_monthly_budget_usd, ai_daily_limit_per_user, prompt_version |

Rules:
- RLS on for every new table. admin: all. purchaser: read all, approve receipts. site_staff: insert receipts and read their own. Only the Edge Functions (service role) write `receipt_reads`.
- Storage bucket `receipts`, private. Path `yyyy/mm/<file_hash>.<ext>`. Opened in the app with short-lived signed links.
- No full names, addresses or full card numbers stored in any column or json. The function strips any that slip through.
- The Claude tab reads a view `v_ai_costs` built on `receipts` + `receipt_reads` + `receipt_reviews` (cost by month, model, source, input type, sender, supplier; pass rate; retries).
- Order link: `orders.receipt_id` (nullable) so an order can open its receipt image.

Planned migrations (numbers at this writing):
- **017**: receipts, receipt_reads, receipt_reviews, item_aliases, supplier_aliases, supplier_hints, ai_prices, app_settings columns, orders.receipt_id, pg_trgm extension, RLS and policies.
- **018**: storage bucket and its policies.
- **019**: receipt_channels and `v_ai_costs` view.
(017 and 018 could be one; kept apart so storage can be checked on its own.)

---

## 9. Build phases
One PR per phase unless noted. Tests must pass (`N / N passed`). New behaviour gets `ok()` checks in tests/qa.js. README decisions and CODE_MAP updated each PR.

**Phase 0: setup (Dean, no code)**
- Buy $10 API credits in the developer console; set the console spend limit; check auto-reload is OFF.
- Create an API key; add it as a Supabase Edge Function secret `ANTHROPIC_API_KEY`. Never paste it in chat.
- Answer open decisions A, B, C, F.
- Start the test set: download 15 to 20 past Amazon invoices as PDFs into one folder.

**Phase 1: database (017, 018)**
- Claude writes migrations, explains in plain words, Dean approves, Claude applies.
- Claude checks with Supabase tools: tables, RLS on, policies per role, bucket private.

**Phase 2: memory first, zero API cost** (branch `feature/receipt-memory`)
- Point today's copy-paste scan.html at the new tables; matching per section 7; "Did you mean" before new SKUs; cent rule (B); supplier rule (A).
- Test using the free copy-paste route: paste the Amazon receipt twice. Second time, the RESCue line must match the SKU with no new SKU created. This proves the duplicate-SKU fix without spending anything.

**Phase 3: reader function** (branch `feature/read-receipt-fn`)
- Edge Function `read-receipt`: sign-in check, role check, size/type check, fingerprint check, budget and daily limit check, call, checks, optional retry, log `receipt_reads` with real tokens and cost, return form.
- Test: the Amazon PNG only, 1 to 3 calls, expect under 5 cents total. Compare every field by hand. Log the run in `PROMPT_LOG.md`.

**Phase 4: scan page upload** (branch `feature/scan-upload`)
- Take photo / choose file, shrink, fingerprint, upload, read, review side by side with the image, warnings, Save / Reject. Copy-paste stays as a fallback link. Order page gets "View receipt".
- Design rules: 16 px fields, 44 px taps, msg()/ask() only, 360/390/768/1200 px, light and dark. Phone tests on a real phone.
- Run the test set once (about 20 calls, ~10 cents).

**Phase 5: Claude tab on admin page** (branch `feature/claude-tab`)
- Month spend vs budget; cost per receipt; by source, input type, model, sender, supplier; pass rate overall and per supplier; most-corrected fields; retries; recent receipts list with links. Settings box for budget, daily limit, models, ai_enabled. Admin only (RLS, not just hidden).

**Phase 6: test-set runner and hints** (branch `feature/receipt-evals`)
- Admin button: "Re-run test set with prompt vN / model X" using batch mode; shows old vs new accuracy. Supplier hints editor.

**Phase 7: Slack intake** (branch `feature/slack-receipts`, migration 019)
- Slack app scopes: `files:read`, `chat:write`, events `file_shared` (or message `file_share`). Signing secret and bot token as function secrets.
- Edge Function `slack-receipt`: verify Slack signature; answer Slack within 3 seconds and do the work after (Slack retries slow replies, so dedupe on event id and file fingerprint); only channels in `receipt_channels`; only image/PDF files; save, read, create pending receipt; reply in the thread: "Read: Amazon, $119.26, 1 line. Review: <link>". Pending receipts show on tasks.html with a count badge.
- Never auto-save from Slack.
- Admin page: manage receipt channels.

**Phase 8: QA and cleanup**
- tests/QA_SHEET_SCAN_AI.md from the template, one test at a time. Test rows prefixed `RCPTQA-`. Clean up children first; keep only what Dean asks.

---

## 10. Risks
| Risk | Guard |
|---|---|
| Wrong numbers saved as a real order | Arithmetic checks, warnings, nothing saves without review |
| Duplicate SKUs keep growing | Alias memory, "Did you mean" before new SKU, fix proven in Phase 2 for free |
| Spending runs away | Console limit, app budget, daily limit, fingerprint, ai_enabled switch |
| Bad correction teaches the system the wrong thing | Aliases are per supplier and editable; hints and prompt changes are human-reviewed and tested on the test set first |
| Personal data stored | Prompt forbids it, function strips it, schema has no field for it, bucket private |
| API down | Copy-paste route stays |
| Slack spam or duplicates | Allowed channels only, signature check, event and file dedupe, review required |
| Storage growth | ~0.5 to 2 MB per receipt; review a retention rule after 6 months |
| Prices change | Prices in a table, cost computed from real token counts |

## 11. What Claude needs from Dean to start
1. Phase 0 done (credits, key in Supabase secrets, auto-reload off).
2. Answers to A, B, C, F.
3. The Amazon invoice PDFs for the test set (attach in chat or a connected folder).
