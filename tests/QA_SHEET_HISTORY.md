# QA sheet: Order history (history.html), round 1

Copy this to `tests/QA_SHEET_HISTORY.md` in the repo through a PR (not on `main`). Tester: Dean. Claude asks ONE test at a time; Dean answers PASS / FAIL (plus what he saw) / SKIP. "Claude checks" = Claude runs the SQL with the Supabase tools. Dean never runs SQL.

Run rules (from the template, unchanged): a failed test does not stop the run unless a later test needs it. Failures are collected in section 7 and fixed at the end, one PR each. Keep a running count in the Result column.

## 1. Start here
- Repo: `deanymar/dog-stop-inventory`, page on `main` (GitHub Pages). Supabase project `mksihwrogjvvldttlovv`.
- Read first: `CLAUDE.md`, `README.md` (section 8 decisions; last used row D64), `CODE_MAP.md` (find `historyPage`, `bindEdit`, `bindClose`, `bindReceipt`).
- Next migration number: 017 is not yet in the migration list; check `list_migrations` before any DB change. Migrations 015, 016 and later receipt/Slack ones are applied.
- Hard refresh on Dean's Mac: Cmd+Shift+R.
- Target length: about 5 minutes per test, one test per message.

## 2. What this page does
Order history lists up to 500 orders, newest first, with status, lead time and total. Search box, supplier, status (plus close reasons), Reset filters, Export to Excel. Click a row to open its lines. Pencil edits one line (quantity, unit price, freight, duty/tax, other). Trash closes the order with a reason. Nothing is deleted and the order stays in history.
- Status: Closed (has a close reason) takes priority, then Received (every line fully received), Partly received, Not received.
- Lead time: first arrival date minus order date, in days. "—" when nothing has arrived.
- Line save: quantity must be more than 0 and not below what is already received. Costs cannot be negative. Recalculated on save.
- Close: asks for a reason from the list, then calls the `close_order` database function. Success message: "<order> closed." and the list refreshes.
- Export: .xlsx of the rows on screen (one row per order line). Falls back to .csv if the library fails to load.
- Receipt: "View receipt" opens a signed link for 10 minutes. Only if the order has a linked receipt.
- Not on this page: adding or deleting orders, editing received deliveries (use site.html), order header editing.
- Dates: order dates are plain dates. Lead time is calculated in the browser from those dates.

## 3. What the database enforces (verified Dec 18 2026)
- `orders.closed_at` is null until closed. `close_order(p_order_id, p_reason_id)` (SECURITY DEFINER):
  - raises "Only admins and purchasers can close an order" for any role other than admin or purchaser (active profiles only);
  - raises "Choose a reason from the list" when the reason is not an active `close_reason_lkp` row;
  - sets `closed_at` and `close_reason_id` only where `closed_at is null`; otherwise raises "This order is already closed or does not exist".
- `close_reason_lkp`: 10 rows, all active. Ids 1 to 10: Cancelled, no longer needed; Duplicate order; Wrong item ordered; Supplier could not ship; Received, order complete; Other (id 6, sort 6); Price changed; Found a better supplier; Supplier out of stock; Lost in shipping. Page lists "Other" last.
- Orders in the database: 55 (ids 131 to 135 from earlier rounds, plus 50 `HISTQA-` test orders). None closed yet.
- `order_lines` update: NOT checked by the database against received quantity. The "cannot be less than received" rule lives only in the page code.
- Rounding: "Line total is rounded to cents by the database" (page comment). Not re-verified in this round; check it when a money test runs.
- RLS by role: admin = read and close; purchaser = read and close; site_staff = read only for orders, cannot close. Line-edit rights by role: NOT verified yet (test J).
- Receipt file access: page comment says staff can read receipt files under migration 018 storage rules. Not verified yet (test I).

## 4. Known risks (flagged before the run)
1. Quantity below received is blocked only in the browser (test C2). If it fails, the decision is whether the database must refuse it too.
2. Closed orders can still have their lines edited (no check in the update path). Test C5 checks it. Decision: block editing of closed orders, or allow it?
3. The list loads only the newest 500 orders. Older orders do not appear at all, and filters work only on those 500 (test K2). Decision: raise the limit or add paging.
4. Reason dropdown is built when the page loads. A reason added in the lookup table after load needs a page reload (test G2).
5. Closing an order stops its late-order reminders and moves it to the dashboard Closed list (test L1). Any test order closed in this round must be recorded in section 9 and the reminders checked.
6. Receipt view depends on storage rules not yet verified (test I1).

## 5. Test data
- Prefix for any new test record: `HISTQA-###` (orders) and `HISTQA Supplier X` (suppliers), so cleanup is by prefix.
- Existing rows used for read-only tests: orders 131 to 135 (`TEST-ORDER-M1`, `TEST-ORDER-T1`, `TEST-ORDER-T3`, `LOGQATenWe-20261217-6580`, `112-6051122-6170627`). Note: these are test rows, not real orders.
- DONE Dec 18 2026 (Dean approved): 50 test orders `HISTQA-001` to `HISTQA-050`. Supplier `LOGQA Ten West Pet Supply`, site `LOGQA Site Main`, order dates 2026-11-01 to 2026-12-17, 66 order lines on SKUs 14 to 17 (`LOGQA-SKU-DISINF`, `Chew_Toy_SKU`, `Puppy_Pads_SKU`, `testtt`). All open. No deliveries recorded, so every HISTQA order shows "Not received". Database total: 55 orders.
- Money check: to be set when the first money test runs (C3). Claude will compute the expected totals from the stored rows, not guess.
- Random pick for test G1 and L1: `HISTQA-001` (order id 145, dated 2026-11-08). Closing it is the test itself: Dean does it on the page.

## 6. Tests
Result column: PASS / FAIL / SKIP, with a short note for FAIL.

- **A. Page load and layout**
  - A1 | Needs: none | Steps: open history.html | Expected: list loads, no red message bar, heading "Every order placed..." shows, search, supplier, status, Reset filters and Export buttons are in that order | Result:
  - A2 | Needs: A1 | Steps: look at the status dropdown | Expected: Any status, Not received, Partly received, Received, Closed, then a "Closed because" group with the 10 reasons, "Other" last | Result:
  - A3 | Needs: A1 | Steps: look at the order list order | Expected: newest order date first | **Claude checks:** orders ordered by order_date desc | Result:
- **B. Calculations and live values**
  - B1 | Needs: A1 | Steps: click row of order 131 | Expected: lines open below; unit costs show 3 decimals ($x.xxx); line total shows money with 2 decimals | **Claude checks:** order_lines for order 131, unit costs and line_spend | Result:
  - B2 | Needs: B1 | Steps: read lead time for an order with no arrival | Expected: "—" | Result:
- **C. Lines (edit)**
  - C1 | Needs: B1 | Steps: pencil on one line, set quantity to 0, Save | Expected: message "Quantity must be more than 0." and nothing saved | **Claude checks:** that line's quantity unchanged | Result:
  - C2 | Needs: C1 | Steps: set quantity lower than received (if a line has received >0; if none, SKIP and log as untested) | Expected: "Quantity cannot be less than the N already received." | Result:
  - C3 | Needs: C1 | Steps: change unit price to a new value, Save | Expected: "Line updated.", list redraws, totals change | **Claude checks:** order_lines row shows the new price and line_spend rounded to cents | Result:
  - C4 | Needs: C3 | Steps: pencil, change a value, press Cancel | Expected: row returns to the old values, nothing saved | **Claude checks:** values unchanged | Result:
  - C5 | Needs: a closed order (only after L1) | Steps: pencil a line on a closed order | Expected (per decision): see risk 2. Record what happens | Result:
- **D. Status and save results**
  - D1 | Needs: B1 | Steps: find order 131 status | Expected: "Not received" (nothing received) | **Claude checks:** inventory_records sum for order 131 is 0 | Result:
  - D2 | Needs: D1 | Steps: set status filter to Not received | Expected: order 131 and other open orders with nothing received shown; no closed orders | Result:
  - D3 | Needs: none extra. Partly received and Received cannot be tested with the current data (no deliveries on HISTQA orders). SKIP unless deliveries are added | Result:
- **E. Duplicates and rollback** (not used on this page; SKIP unless a later sheet adds it)
- **F. Keyboard**
  - F1 | Needs: A1 | Steps: type an order number in search, do not press Enter | Expected: list filters as you type | Result:
  - F2 | Needs: C3 | Steps: in an edit row press Enter in a cost box | Expected: row saves (Enter triggers Save) | Result:
- **G. Close reasons (trash can)**
  - G1 | Needs: A1 | Steps: trash on HISTQA-001 and choose a reason | Expected: "<order> closed."; row shows the reason in small text under the status | **Claude checks:** orders.closed_at set and close_reason_id = chosen id | Result:
  - G2 | Needs: G1 | Steps: after a reason is added in the lookup table, reload | Expected: new reason appears in the status filter; no reload needed for the trash popup | Result:
  - G3 | Needs: G1 | Steps: trash on an already closed order | Expected: no trash button shown on closed rows | Result:
- **H. Odd input**
  - H1 | Needs: A1 | Steps: find a long order number (more than 8 characters) | Expected: cut to 8 characters with "…", full number in the tooltip and in the opened row | Result:
  - H2 | Needs: C1 | Steps: enter a negative unit price and Save | Expected: "Quantity must be more than 0 and costs cannot be negative." | Result:
- **I. Receipt view**
  - I1 | Needs: a linked receipt (none exists yet; SKIP if none) | Steps: View receipt | Expected: receipt image or PDF link shows; button changes to "Close receipt" and back | Result:
- **J. Who can use it**
  - J1 | Needs: a site_staff login | Steps: open history, try trash | Expected: trash on open orders gives the message "Only admins and purchasers can close an order" | **Claude checks:** order not closed after the attempt | Result:
  - J2 | Needs: signed out | Steps: open history.html signed out | Expected: sent to the sign-in page, no order data shown | Result:
- **K. Limits and dates**
  - K1 | Needs: A3 | Steps: note the number of orders on the list | Expected: all orders shown up to 500 | **Claude checks:** count of orders | Result:
  - K2 | Needs: K1 | Steps: check that orders older than the newest 500 are not shown | Expected: per risk 3. NOTE: with 55 orders the 500 limit is not reached, so this test is SKIP for now. It needs 500+ orders to run | Result:
  - K3 | Needs: B2 | Steps: lead time for an order placed late on one day and received the next morning (Central vs Pacific) | Expected: lead time in whole days, same as the database date difference | Result:
- **L. Effects elsewhere**
  - L1 | Needs: G1 | Steps: check the dashboard Closed list and the Slack reminder state for the closed order | Expected: order shows under Closed on the dashboard; no further reminders for it | **Claude checks:** alert_notifications for that order_id | Result:
- **M. Phone and look (DESIGN.md)**
  - M1 | Needs: A1 | Steps: open at 360 px wide, then 390 px | Expected: table scrolls sideways inside its card; pencil and trash are at least 44 px; text fields 16 px; status shows a word | Result:
  - M2 | Needs: M1 | Steps: check light and dark mode at 768 px and 1200 px | Expected: no hard-coded colours; readable in both | Result:
- **N. Export**
  - N1 | Needs: A1 | Steps: Export to Excel with no filter | Expected: file order-history-<date>.xlsx downloads; one row per order line; numbers are numbers | **Claude checks:** row count = total order lines | Result:
  - N2 | Needs: N1 | Steps: filter to one supplier, export | Expected: only that supplier's lines in the file | Result:
  - N3 | Needs: N1 | Steps: filter to a status with no orders, export | Expected: message "Nothing to export. Change the filters first." | Result:

## 7. Failed tests (filled during the run)
| ID | What Dean saw | Root cause (Claude) | Proposed fix | Decision needed? | Re-test result |
|---|---|---|---|---|---|

## 8. Round result
- Count: 0 passed, 0 failed, 0 skipped, of 32 tests (round not started). Test data is ready.
- Decisions Dean has to make before the run: (1) how to handle risks 1 to 3.

## 9. Cleanup (ask Dean first)
- Children first: alert_notifications -> inventory_records -> order_lines -> orders -> pending_tasks -> suppliers. Use prefixes only (`HISTQA`). Check counts before and after.
- Anything that feeds Slack is removed in the same session.
- Kept on purpose: test orders 131 to 135 stay until Dean says otherwise (they are LOGQA/TEST rows from earlier rounds).
- HISTQA-001 to HISTQA-050 and their 66 order lines: created Dec 18 2026 for this round. Delete with the prefix `HISTQA-` (orders, then order_lines) when Dean says the round is done. Check counts before and after. Until then they stay open and will show in the Slack late-order check if they are ever past baseline (ask Dean before any Slack-related test).

## 10. Later rounds
Re-run only failed tests and tests that depend on them. Add a new round section; keep old results.
