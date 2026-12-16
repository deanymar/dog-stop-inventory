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
| Live prompt version | none yet (v1 drafted below) |
| Live schema version | none yet (schema v1 in PLAN.md 5.4) |
| Default model | `claude-haiku-5-5` (planned) |
| Retry model | `claude-sonnet-5-5` (planned) |
| Test set size | 0 approved receipts |
| Overall pass rate | n/a |
| Spend to date | $0.00 of $10 test budget |

---

## 2. Prompt versions

### v1 (DRAFT, Dec 16 2026, not live)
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
Settings: temperature 0, max output tokens 1,500.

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

---

## 6. Model and price notes
Confirm prices on the official pricing page before relying on them; update the `ai_prices` table when they change.

| Date checked | Model | Input $/MTok | Output $/MTok | Source |
|---|---|---|---|---|
| | | | | |
