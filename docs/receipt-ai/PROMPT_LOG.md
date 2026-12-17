<!--
  WHAT: Working log for tuning the AI receipt reader: the live prompt, its versions, test-set runs, supplier hints and lessons.
  WHY:  The model does not learn by itself. This file is how improvements are made on purpose and can be undone. Read it before changing the prompt, schema, model or hints.
  SOURCE: Started Dec 16 2026 [P7, Dec 2026]. Design and rules: PLAN.md in this folder.
-->

# Receipt AI: prompt and tuning log

**How to use this file (rules for Claude and Dean)**
1. Newest entries go at the TOP of each section.
2. Never edit a released prompt version in place. Copy it, bump the number (v1 → v2), change the copy.
3. A new prompt, schema or model goes live only after a test-set run that is at least as good as the current one. Record the run in section 3.
4. The live prompt text in the database/function must match the version marked LIVE here.
5. No personal data in this file: no names, addresses, card numbers (last 4 is fine only if needed as an example), no API keys.
6. Keep entries short: what changed, why (which receipts failed), result.

---

## 1. Current state
| Item | Value |
|---|---|
| Live prompt version | v2 (live since reader v8; text in `supabase/functions/read-receipt/index.ts`, constant `SYSTEM`) |
| Live schema version | v1 (PLAN.md 5.4), with plain types only: no null unions (see v2 notes) |
| Default model | `claude-haiku-5-5` (live) |
| Retry model | `claude-sonnet-5-5` (live, runs only when a subtotal or total check fails) |
| Test set size | 0 approved receipts |
| Overall pass rate | n/a |
| Spend to date | $0.00 of $10 test budget |

---

## 2. Prompt versions

### v1 (Dec 16 2026, superseded by v2; never the live text)
Why: first version, written from PLAN.md 5.3.
System prompt:
```
You read purchase receipts and order confirmations for a pet-care business.
Your only job is to copy what is printed into the record_receipt tool. Do not explain.

Rules:
1. Copy text exactly as printed. Do not fix spelling, shorten, reword or translate item names.
2. Copy numbers exactly as printed. If a value is not printed or you cannot read it, use null and say so in notes. Never guess or calculate a price.
3. unit_price is the price of ONE unit before tax. If only a line total is printed, fill line_total and set unit_price to null.
4. Discounts, coupons and "free shipping" are their own amounts, as negative numbers. Never subtract them from an item price yourself.
5. Copy the printed subtotal, shipping, tax and total exactly as printed, even if they do not add up.
6. Marketplace receipts (Amazon, Walmart, eBay, etc.): store is the website; seller is the "Sold by" name.
7. card_last4 is the last 4 digits of the payment card if printed, else null. Never output a full card number, a person's name or an address.
8. item_code is a printed SKU, item number, ASIN or UPC for that line, else null.
9. Dates as YYYY-MM-DD.
10. confidence is high, medium or low. Use low for anything blurry, cut off or ambiguous, and say which field in notes.
```
Tool: `record_receipt`, input schema = schema v1 (PLAN.md 5.4). tool_choice forces this tool.
Settings (v1 draft): temperature 0, max output tokens 1,500. Not used live: Haiku rejects `temperature`, so it is not sent.

### v2 (live, Dec 17 2026, reader v8)
Why: changes made while testing on the Amazon receipt (Dec 16 2026).
Changes from v1:
- Rules 2, 3, 7 and 8: "use null" became "leave it out". The model was returning the text "null" in the fields.
- Temperature is not sent (Haiku rejects it). Retry uses `tool_choice` auto (Sonnet rejects a forced tool).
- The raw model output is stored in `receipt_reads.raw_output` for every read.
- Schema: plain `type` fields only, with no null unions.

System prompt (live, exact copy of the `SYSTEM` constant):
```
You read purchase receipts and order confirmations for a pet-care business. Your only job is to copy what is printed into the record_receipt tool. Do not explain.
Rules:
1. Copy text exactly as printed. Do not fix spelling, shorten, reword or translate item names.
2. Copy numbers exactly as printed. If a value is not printed or you cannot read it, leave it out and say so in notes. Never guess or calculate a price.
3. unit_price is the price of ONE unit before tax. If only a line total is printed, fill line_total and leave unit_price out.
4. Discounts, coupons and "free shipping" are their own amounts, as negative numbers. Never subtract them from an item price yourself.
5. Copy the printed subtotal, shipping, tax and total exactly as printed, even if they do not add up.
6. Marketplace receipts (Amazon, Walmart, eBay, etc.): store is the website; seller is the "Sold by" name.
7. card_last4 is the last 4 digits of the payment card if printed, else leave it out. Never output a full card number, a person's name or an address.
8. item_code is a printed SKU, item number, ASIN or UPC for that line, else leave it out.
9. Dates as YYYY-MM-DD.
10. confidence is high, medium or low. Use low for anything blurry, cut off or ambiguous, and say which field in notes.
```

---

## 3. Test-set runs
Record every run, including failed experiments.

| Date | Prompt | Model | Receipts | Pass rate | Field errors (top 3) | Cost | Shipped? | Notes |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

---

## 4. Supplier hints
One line per hint. Hints are added only after the same correction happens 2+ times for that supplier (PLAN.md 7.4).

| Added | Supplier | Hint text | Why (which corrections) | Active |
|---|---|---|---|---|
| | | | | |

---

## 5. Lessons and failure patterns
Things learned from real receipts that are not yet a hint or prompt change.

- Dec 16 2026, Amazon order (seller Ten West): no item code printed, so SKU matching must rely on the description alias. Item title is very long; normalize and key on the first ~80 characters. Free shipping shows as +2.99 then -2.99.
- Dec 17 2026, same order: the save step put the -2.99 credit into the unit price (53.595) and kept the +2.99 as freight (1.495). Fixed in scan.html: a credit now cancels shipping first, so the correct result is unit price 55.09 and freight 0.00. Not a prompt change.

---

## 6. Model and price notes
Confirm prices on the official pricing page before relying on them; update the `ai_prices` table when they change.

| Date checked | Model | Input $/MTok | Output $/MTok | Source |
|---|---|---|---|---|
| | | | | |
