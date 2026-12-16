# QA sheet: Log order (log.html), round 1

Written Dec 15 2026 so a NEW chat can run it with no memory of the old one. Tester: Dean. Claude asks ONE test at a time; Dean answers PASS / FAIL (plus what he saw) / SKIP.
Rule: a failed test does not stop the run unless a later test depends on it (see "Needs"). Failed tests are collected in the table at the bottom and fixed at the end, then re-run.
Same method as `tests/QA_SHEET.md` (the dashboard sheet). Read that file once for the style.

## Start here (for the new chat)
- Repo: `deanymar/dog-stop-inventory` (static HTML/JS on GitHub Pages, Supabase project `mksihwrogjvvldttlovv`). Read `CLAUDE.md`, `README.md` (section 8 = decision rows; the last one on `main` is D55, and D56 arrives when PR #22, the 30 second cron wait, is merged) and `CODE_MAP.md` first.
- Dean's style: short, informal answers. He asked for ONE test at a time. Honest assessment over encouragement.
- Process rules that matter: never commit to `main`; branch `<type>/<kebab-name>` off latest `main`; one PR at a time (merge order matters when PRs touch the same file, and Dean merges). Every fix updates the README decision row, `CODE_MAP.md` if a function or table changes, and adds a check to `tests/qa.js`; `npm test` must end `N / N passed`. Ask Dean before any database or function change. Explain every migration in plain words (what it is, what it changes) next to its number. Next migration number is 015.
- Never ask for or paste secrets. The sandbox cannot reach supabase.co with curl; use the Supabase tools for SQL.
- Tell Dean what hard refresh means on his Mac: Cmd+Shift+R.

## What this page does (so expected results are not guessed)
`log.html` = "Log order". Cards: **Order** (Order number from supplier, Supplier, Destination site, Order date) and **Lines** (SKU, Quantity, Unit price, Unit freight, Unit duty/tax, Unit other, live Landed unit cost and Line total, Add line, a table of lines with pencil and trash), then **Save order**.
- Supplier and SKU dropdowns end with "+ Add new supplier…" / "+ Add new SKU…", which reveals a small form (button stays off until the boxes are filled).
- Save order: checks in this order: order number, supplier, site, at least one line. Then inserts the order, then its lines. If the lines fail, the order is deleted again (manual rollback). Success message "Order saved." and the page resets.
- Order date defaults to today in the BUSINESS timezone (People page, Business settings; Central today), not the UTC date.
- Deliveries are NOT recorded here (that is the site page / Scan receipt).
- A task handed over from Pending tasks arrives through `sessionStorage` and pre-fills the order number, SKU and site; saving marks the task done and goes back to tasks.html.
- Enter key: in the Order card = Save order; in the Lines card = Add line; in the new-supplier box = Add supplier; in the new-SKU boxes = Add SKU.

## What the database enforces (verified Dec 15 2026)
- `orders`: unique (order_number, supplier_id). Same number for the same supplier is refused; same number for a different supplier is allowed.
- `order_lines`: unique (order_id, sku_id); quantity_ordered > 0; unit_price, unit_freight, unit_duty, unit_other all >= 0.
- `order_lines.landed_unit_cost` = price + freight + duty + other (generated). `line_spend` = round(landed x quantity, 2) (generated).
- `skus.sku_code` is unique. `suppliers.name` is unique ignoring upper/lower case (index `suppliers_name_lower_uq`), so `Acme` and `ACME` count as the same supplier. `orders.order_number` is NOT case-insensitive (exact text, per supplier).
- RLS: admin = everything. Purchaser = manage orders, order_lines, suppliers, pending_tasks; **SKUs are READ-ONLY for purchasers** (only admin can insert a SKU). Site staff = read only, and the app sends them to the Sites page.

## Known risks to look at (flagged BEFORE the run, so they are not a surprise)
1. **Purchaser + "Add new SKU"** (G6): the page offers it to purchasers but the database only lets admin create SKUs. Expect "You do not have permission to do that." Dean decides: let purchasers add SKUs (policy change) or hide the option for them.
2. **Cent rounding** (B4): the preview is computed in the browser (floating point), the stored line_spend is rounded by the database. A price like 3.335 x 3 can show a different cent in the preview than the saved value.
3. **Negative or blank numbers** (C5, C6): the boxes say min 0 but a typed minus sign may get through to the database check.
4. **Future order dates and odd order numbers** (H2, H4): no rule is written down; the run records what happens and Dean decides.
5. **The Slack job runs at 8:00 AM Central.** A test order that creates an alert (L1) gets posted to Dean's REAL Slack channel if it is still there at 8 AM. Delete it the same session.

## Test data
- Name every order you create `LOGQA-001`, `LOGQA-002`, … Name any supplier `LOGQA Supplier X` and any SKU `LOGQA-SKU-X`. Cleanup is by those prefixes.
- The dashboard QA data (QA Supplier A to E, QA-SKU-01 to 08, sites qa-s1 to qa-s3, orders QA-001 to QA-100) is still in the database; use it for suppliers, SKUs and sites. Baselines per supplier + SKU pair are in `sku_baseline_overrides` (look up a pair for L1).
- Money check numbers: price 5.00 + freight 0.50 + duty 0.25 + other 0.25 = landed 6.00; x quantity 100 = 600.00.

## Tests
Result column: PASS / FAIL / SKIP, with a short note for FAIL. "Claude checks" = Claude runs the SQL, Dean does not.

### A. Page load and layout
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| A1 | | Hard reload Log order (Cmd+Shift+R). | Two cards (Order, Lines) and a Save order button. A short hint sentence at the top. No red message bar. | PASS |
| A2 | A1 | Look at the Order card. | Boxes: Order number (from supplier), Supplier, Destination site, Order date. Supplier and site dropdowns are filled. Order date shows today's date in Central time. | PASS |
| A3 | A1 | Open the Supplier dropdown, scroll to the end. Then the SKU dropdown. | The LAST item in each is "+ Add new supplier…" and "+ Add new SKU…". Nothing else after it. | PASS |
| A4 | A1 | Look at the Lines card before typing. | Freight, duty and other start at 0. Landed unit cost $0.00, Line total $0.00. The lines table is empty. | PASS |
| A5 | A1 | After 6 PM Central, look at the Order date. | It is TODAY's Central date, not tomorrow's (this was the UTC bug, QA A4 on the dashboard). Do this one in the evening. | PASS |

### B. Live cost preview
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| B1 | A1 | Quantity 100, Unit price 5, freight 0.5, duty 0.25, other 0.25. | Landed unit cost $6.00, Line total $600.00. Both update as you type, no button needed. | PASS |
| B2 | B1 | Clear the quantity. | Line total goes to $0.00; landed cost stays $6.00. | PASS |
| B3 | B1 | Type only a price (quantity empty) and leave the rest 0. | No error, no NaN, no blank. Dollar amounts with 2 decimals. | PASS |
| B4 | B1 | Quantity 3, price 3.335, others 0. Note the Line total. Claude later reads the saved line_spend (see D2 pattern). | Record both numbers. Expected: they match to the cent. If the preview shows $10.00 and the database says 10.01 (or the reverse), that is a FAIL: preview computed in the browser, stored value rounded by the database. | FAIL: preview $10.00, database $10.01 (see failed table) |

### C. Lines: add, edit, remove, checks
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| C1 | B1 | Choose QA-SKU-01, quantity 100, price 5, freight 0.5, duty 0.25, other 0.25, press Add line. | One row in the table: SKU, Qty 100, Landed cost $6.00, Total $600.00, with pencil and trash buttons. Quantity and price boxes clear; freight/duty/other keep their values. | PASS |
| C2 | C1 | Add a second line with QA-SKU-02, quantity 40, price 3. | Two rows. The first row is unchanged. | PASS |
| C3 | C2 | Press the pencil on the first line. | The line leaves the table and its values go back into the boxes (SKU, quantity, price, freight, duty, other). The preview shows $6.00 / $600.00. Focus is in Quantity. | PASS |
| C4 | C3 | Change the quantity to 120 and press Add line. | One row for the SKU again with Qty 120 and Total $720.00. No duplicate row. | PASS |
| C5 | C2 | Try Add line with no SKU chosen, then with quantity 0, then with a blank price. | Each time a red message in plain words ("Choose a SKU…", "Enter a quantity and a unit price."). No row added. | PASS |
| C6 | C2 | Try to add QA-SKU-01 again while it is already in the table. | Red message "That SKU is already on this order." No second row. | PASS |
| C7 | C2 | Press the trash on a line. Press Cancel. Press the trash again and confirm. | A popup "Are you sure you want to remove this line?" (an on-screen popup, not a browser alert). Cancel keeps the line; Remove deletes only that line. | PASS |
| C8 | C2 | Try a price of 0 (free sample), a quantity of 2.5, and a price of -5. | Record what happens for each. Expected: 0 is accepted (price just needs to be filled in); 2.5 is accepted (step any); -5 is stopped with a readable message either now or when saving (see E5). Dean decides if any of these should be blocked earlier. | PASS (price 0 and qty 2.5 accepted; negative price blocked on save for now, entry block requested) |

### D. Saving an order
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| D1 | C2 | With the Order card empty, press Save order. Then fill the order number only and Save. Then pick a supplier too and Save with no lines. | Three different red messages, in this order of checks: order number, then supplier, then site, then "Add at least one line." Nothing saved. | PASS (supplier and site checks not reachable: both dropdowns are preselected) |
| D2 | C2 | Order number `LOGQA-001`, supplier QA Supplier A, site qa-s1, today's date, two lines (as C1 + C2). Press Save order. | Green "Order saved." The page resets to empty. The notification badge in the header does not show an error. **Claude checks:** one `orders` row LOGQA-001 with the right supplier, site and date; two `order_lines` rows; landed_unit_cost 6.00 and line_spend 600.00 on the first. | PASS |
| D3 | D2 | Open Order history. | LOGQA-001 is at or near the top with the right supplier, site, date, total (sum of the two lines) and status "Not received". Click it: both lines with costs. | PASS |
| D4 | D2 | Open the dashboard. | Orders placed and Open each went up by 1 (check against the number before). | PASS |
| D5 | C2 | Fill an order and press Save order twice very fast (or double-click). | Exactly ONE order is created (the button turns off while saving). **Claude checks** there is one LOGQA row, not two. | PASS |
| D6 | D2 | Save an order with a date from last month. | It saves with that date; Order history shows that date; the dashboard counts it in the right month's Spend chart. | PASS |

### E. Duplicates and rollback
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| E1 | D2 | Log `LOGQA-001` again for the SAME supplier (QA Supplier A) with any line. | Red message "Order LOGQA-001 already exists for this supplier." Nothing new is created. The form keeps what you typed (the Save button is on again). | PASS |
| E2 | E1 | Log `LOGQA-001` for a DIFFERENT supplier (QA Supplier B). | Saves. (Same number, different supplier is allowed.) | PASS |
| E3 | D2 | Type the order number with spaces around it: `  LOGQA-002  `. Save. | Saved as `LOGQA-002` (trimmed). **Claude checks** the stored value has no spaces. | PASS |
| E4 | D2 | Type `logqa-001` (lowercase) for QA Supplier A and save. | Record what happens. The database rule is exact text, so a lowercase twin is probably ACCEPTED. Dean decides if order numbers should be case-insensitive. | FAIL: lowercase twin accepted (see failed table) |
| E5 | C8 | Add a line with a negative price (for example -5) and press Save order. | A readable red message ("Quantity must be more than 0 and costs cannot be negative.") and the order is NOT left behind. **Claude checks** there is no LOGQA row without lines (the order is deleted again after the lines fail). | PASS |
| E6 | E5 | Look at Order history and the dashboard counts. | No half-saved order appears. Counts unchanged by the failed save. | PASS (database check: no order without lines) |

### F. Keyboard
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| F1 | A1 | Click in Order number and press Enter. | Same as pressing Save order (you get the first validation message if the form is empty). | PASS |
| F2 | A1 | Fill a line and press Enter while the cursor is in Quantity or Price. | The line is added (same as Add line). It does NOT save the order. | PASS |
| F3 | A1 | Press Tab through the page from the top. | Order number > Supplier > Site > Date > SKU > Quantity > prices > Add line > Save order, in a sensible order. A visible focus outline on every stop. | PASS |

### G. Adding a new supplier or SKU on the spot
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| G1 | A3 | Choose "+ Add new supplier…". | A small form appears with "New supplier name" and an Add supplier button that is OFF until you type a name. | PASS |
| G2 | G1 | Type `LOGQA Supplier X` and press Add supplier. | Message "Supplier added." The form closes, the supplier is selected in the dropdown, the box is empty again. | PASS |
| G3 | G2 | With "+ Add new supplier…" selected (no new one added) press Save order. | Red message "Choose a supplier, or add the new one first." Nothing saved. | PASS |
| G4 | G2 | Add `LOGQA Supplier X` again. Then add `logqa supplier x`. | Both are refused with the red message "LOGQA Supplier X was already added." (the second one with its own typed name), and no second supplier appears in the dropdown (names are unique ignoring case). | PASS |
| G5 | A3 (admin login) | Choose "+ Add new SKU…". Code `LOGQA-SKU-X`, description `Test`, a unit of measure. | The Add SKU button is off until code AND description are filled. After adding: "SKU added.", it is selected. The unit-of-measure list matches the Setup page. | PASS |
| G6 | G5 | Repeat G5 while signed in as a PURCHASER. | Expected by the database: "You do not have permission to do that." If so, that is a FAIL on design: the page offers the option but the database refuses. Dean decides (see Known risk 1). | FAIL: purchaser SKU option offered, refused (see failed table) |
| G7 | G5 | Add a SKU with a code that already exists (for example `QA-SKU-01`). | Red message "QA-SKU-01 was already added." Not a duplicate row. | PASS |
| G8 | G2 | In the new-supplier box press Enter. | Same as Add supplier (only if the button is on). | PASS |

### H. Odd input (record, then Dean decides)
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| H1 | A1 | Order number of 60 characters, then of only spaces. | Spaces only = "Enter the order number from the supplier." The 60 characters: record whether it saves and how Order history shows it (does it wrap or break the layout?). | FAIL: 54-character number wraps the row (see failed table) |
| H2 | A1 | Set the order date to a date one year in the FUTURE and save. | Record what happens. There is no written rule. If it saves, it will not count in dashboard ranges that end today. Dean decides whether to block future dates. | FAIL: future date saved (see failed table) |
| H3 | A1 | Clear the Order date box completely and press Save order. | A readable message, or the default date is used. Not a raw database error, not a blank page. | FAIL: raw database text shown (see failed table) |
| H4 | A1 | Type a very large quantity (1000000000) and a price of 0.001. | Record the preview and what is saved. No crash; money shown with 2 decimals. | PASS |

### I. From the Pending tasks page
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| I1 | | **Claude creates** one pending task with reference `LOGQA-TASK-1`, a SKU and a site. On Pending tasks click its "Log order" action. | Log order opens with Order number `LOGQA-TASK-1`, the SKU and the site already chosen. | PASS |
| I2 | I1 | Add a line, Save order. | Order saved, and you land back on Pending tasks. The task now shows as done. **Claude checks** the task has status done and the new order id. | PASS |
| I3 | I2 | Open Log order from the menu again. | The form is EMPTY (the handed-over task is cleared; it must not refill itself). | PASS |
| I4 | I1 | Start from a task, then leave without saving (go to the dashboard) and come back to Log order from the menu. | Record whether the old task still pre-fills the form. Expected: it does not keep pre-filling after you leave. | FAIL: old task pre-fills after leaving or signing out (see failed table) |

### J. Who can use it
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| J1 | | Signed out, open log.html directly. | The sign-in page, not the form. | PASS |
| J2 | | Sign in as a purchaser and log an order (as D2). | Works (purchasers manage orders, lines and suppliers). | PASS |
| J3 | | Sign in as site staff and open log.html directly. | You are sent to the Sites page. The menu shows only Sites. | PASS (no sites assigned to the test account) |
| J4 | | Sign in as a purchaser. Look at the menu. | Log order is there; People is not. | PASS |

### K. Timezone and dates
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| K1 | A2 | Compare the default Order date with today's date in Dallas. | Same date. At 8 PM Central it must not say tomorrow. | PASS |
| K2 | K1 | On the People page change the Business timezone to Pacific, reload Log order. Change it back after. | The default date follows the saved setting (at 8 PM Central it is still the same day in Pacific). Put it back to Central. | PASS (same date at 9 PM; midnight to 2 AM check still to do) |

### L. Does an order feed the alerts?
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| L1 | D2 | **Claude picks** a supplier + SKU pair that has a baseline in `sku_baseline_overrides` (for example baseline 10 days, grace 2) and tells Dean which to choose. Log `LOGQA-OLD`, order date 20 days ago, one line for that pair. Open the dashboard. | LOGQA-OLD appears in Lead-time alerts as "In transit overdue" with Days 20 and Days over 10 (20 minus the baseline of 10). **Delete the order right after (cleanup SQL below) so the 8 AM Slack job does not post it.** | PASS |
| L2 | D2 | Log an order dated TODAY for the same pair. | No alert for it (it is not late). | PASS |
| L3 | L1 | Delete LOGQA-OLD (Claude runs cleanup for it). Reload the dashboard. | The alert is gone. | PASS |

### M. Phone and look (DESIGN.md)
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| M1 | | Open Log order on a phone. | No sideways scroll on the page itself. Fields stack in one column; buttons are easy to tap (about 44px). | SKIP (phone) |
| M2 | M1 | Tap Quantity and the price boxes. | A number keyboard opens. Typing a decimal point works. | SKIP (phone) |
| M3 | M1 | Add 5 lines on the phone. | The lines table scrolls sideways inside its card. The pencil and trash buttons stay tappable. | SKIP (phone) |
| M4 | M1 | Open the remove-line popup on the phone. | The popup fits the screen, both buttons readable and tappable, no text cut off. | SKIP (phone) |
| M5 | M1 | Look for red or green meaning with no words. | Every message has words. Nothing depends on colour alone. | PASS |
| M6 | | Look for a browser pop-up (the grey system alert) anywhere on this page. | None. Confirmations use the on-screen popup. | PASS |

## Failed tests (fill in during the run; fixed at the end)
| ID | What Dean saw | Cause | Fix | Re-test |
|---|---|---|---|---|
| B4 | Preview $10.00 (3.335 x 3); database will store $10.01 | Browser decimal maths vs exact numeric in database | Preview uses exact decimal maths, half up (PR #26, D59) | Pending: re-test after merge |
| E4 | `logqa-001` saved next to `LOGQA-001` for the same supplier | Order numbers compared as exact text | Migration 015 and capitals on save (this PR, D57) | Pending: re-run after merge |
| G6 | Purchaser sees "+ Add new SKU…" and is refused | Database lets only admins add SKUs; the page offers it to everyone | Hidden for non-admins on Log order, Scan receipt and Setup (PR #27, D60) | Pending: re-test after merge |
| H1 | 54-character order number wraps and makes its row taller | Table cells wrap; no cut-off | One line of 8 characters, full number on hover and when opened (PR #29, D62) | Pending: re-test after merge |
| H2 | Order dated 15 Dec 2027 saved | Calendar has no upper limit | Cap calendar at today, grey out future dates (PR #28, D61) | Pending: re-test after merge |
| H3 | Empty order date shows the raw database text "invalid input syntax for type date" | No check on the page | Always default to today; readable message if bypassed (PR #28, D61) | Pending: re-test after merge |
| I4 | Old task pre-fills the form after leaving, going back, or signing out and in | Task kept in session storage until an order is saved | Cleared as soon as Log order reads it (PR #25, D58) | Pending: re-test after merge |

## Round 1 result
Fill in when the run ends: total tests, passed, failed, blocked, skipped.

Round 1 (Dec 15 2026): 63 tests. Passed 52, failed 7, blocked 0, skipped 4 (M1 to M4, phone, skipped by Dean). Dashboard QA data and LOGQA test rows were cleaned up after the run; LOGQA-004 was kept for the 8 AM Slack check on Dec 16.
Suggested fix order once the failures are known: anything that loses or corrupts data first (E5 rollback, D5 double save), then wrong money (B4), then permissions (G6), then wording and layout.

## Cleanup (Claude runs it ONLY after the run, or right away for L1; ask Dean first)
```sql
-- removes only what this sheet created
delete from public.alert_notifications where order_id in (select order_id from public.orders where order_number ilike 'LOGQA-%');
delete from public.order_lines where order_id in (select order_id from public.orders where order_number ilike 'LOGQA-%');
delete from public.orders where order_number ilike 'LOGQA-%';
delete from public.pending_tasks where reference ilike 'LOGQA-%';
delete from public.skus where sku_code ilike 'LOGQA-%';
delete from public.suppliers where name ilike 'LOGQA %';
```
Dean plans to truncate all tables and reset the indexes when ALL testing is finished, so this cleanup only matters if the Slack job or other pages would show these test rows before then.

## Later rounds (not in this sheet yet)
Orders list pages, Scan receipt, Pending tasks, Sites/QR, Setup, Users/People. Same method.
