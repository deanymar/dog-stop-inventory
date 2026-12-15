# QA sheet: Dashboard (index.html), round 1

Started Dec 13 2026. Tester: Dean (admin login). Claude asks one test at a time, Dean answers PASS / FAIL (plus what he saw) / SKIP.
Rule: a failed test does not stop the run unless a later test depends on it (see "Needs"). Failed tests are fixed at the end, then re-run.

## Test data (so nobody has to re-derive it)
- 100 fake orders `QA-001` to `QA-100`, made by `tests/qa-data/seed_qa_data.sql`. Remove with `tests/qa-data/cleanup_qa_data.sql`.
- 12 supplier + SKU pairs have a fixed baseline (Supplier A 10 days, B 12, C 14, D 16, E 18). Grace = 2 days. An alert needs MORE than baseline + 2.
- Order number ranges: 001-012 on time | 013-024 arrived late | 025-026 arrived at baseline+2 (no alert) | 027 arrived at baseline+3 (alert) |
  028-029 in transit at baseline+2 (no alert) | 030 in transit at baseline+3 (alert) | 031-041 in transit, not due | 042-051 in transit overdue |
  052-059 long overdue | 060-063 partial, still in time | 064-069 partial overdue | 070-077 closed | 078-080 arrived, then closed |
  081-085 two deliveries, complete | 086-100 pairs with no fixed baseline (3 earlier orders give a baseline of 10; QA-093 arrived late, QA-097 in transit overdue, QA-100 has no baseline so no alert).
- Old test orders T-001..T-007 and TEST-SHOWCASE are still there. T-004 and T-005 were already posted to Slack.
- NUMBERS BELOW ARE AS OF Dec 13 2026. Orders age out of the 90-day default range as days pass. To recheck, run:
  `select state, count(*) from v_order_status where order_date >= current_date - 90 group by 1;`

## Expected numbers (Dec 13 2026, default range = last 90 days)
| Tile | Expected |
|---|---|
| Orders placed | 92 |
| Arrived | 45 (10 of them Partial = Yes) |
| Open | 36 |
| Closed | 11 |
Alert lines in the database: 47 = 16 arrived late + 17 in transit overdue + 8 long overdue + 6 partial overdue.
Alert lines on the dashboard BEFORE the first Slack send: 45 (T-004 and T-005 are hidden because they were already posted).

## What changed on Dec 14 2026 (the 8 AM job ran by itself, so E3, E4 and E6 happened on their own)
- The 8:00 AM Central run posted one message and logged 46 lines (44 new, 2 reminders for T-004 and T-005). All 16 Arrived late, 8 Long overdue and 6 Partial overdue lines are logged.
- QA-028 and QA-029 were "baseline + 2" yesterday (no alert) and are "baseline + 3" today, so they now alert. That is the boundary rule working. They are unsent and will be New tomorrow.
- Today's KPI tiles are unchanged: 92 / 45 / 36 / 11. Alert lines in the database: 49 (16 + 19 + 8 + 6).
- Dashboard alert rows today: 33 (49 minus the 16 Arrived late lines that were posted). Use 33 for B1, not 45.

## Tests
Result column: PASS / FAIL / SKIP, with a short note for FAIL.

### A. KPI row
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| A1 | | Hard reload the dashboard (Cmd+Shift+R). Look above the cards. | Four tiles: Orders placed 92, Arrived 45, Open 36, Closed 11. No red message bar. | PASS |
| A2 | A1 | Click "Orders placed". | A list titled "Orders placed (92)" opens with columns Order, Supplier, Ordered, State, Partial, Days. Newest order first. | PASS |
| A3 | A1 | Click "Arrived". | "Arrived (45)". The Partial column says Yes on exactly 10 rows and No on the rest. | PASS |
| A4 | A1 | Click "Open". | "Open (36)". Partial is No on every row. Days for each row = days since it was ordered, up to today. | FAIL: Days is +1 in the evening (UTC date). See F1 |
| A5 | A1 | Click "Closed". | "Closed (11)". An extra Reason column. Reasons seen: Cancelled, no longer needed / Supplier could not ship / Duplicate order / Wrong item ordered / Received, order complete. | PASS |
| A6 | A2 | Click the same tile twice, then click a different tile. | Second click on the same tile closes the list. Clicking another tile switches to it. Only one list is open at a time. | PASS |
| A7 | A1 | Set the "from" date to 30 days ago, press Apply. | The tiles change. Orders placed = Arrived + Open + Closed. Orders placed list count = tile number. | PASS (81/39/31/11 = DB for from-date Nov 1) |
| A8 | A1 | Pick one SKU in the SKU filter, press Apply. | KPI tiles do NOT change (they follow dates only, by design). If you expected them to follow the SKU, mark FAIL and say so: that is a decision to revisit. | FAIL (design): tiles should follow the SKU. See F5 |
| A9 | A1 | Look at the tile text. | Each tile shows a word label and a number (no colour-only meaning). Labels readable. | PASS |

### B. Lead-time alerts card
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| B1 | | Scroll to "Lead-time alerts". Count the rows. | 33 rows on Dec 14 (45 before the first send; Arrived late lines vanish once posted). | PASS (33 rows) |
| B2 | B1 | Look at the Status column. | You see all four: In transit overdue, Arrived late, Long overdue, Partial overdue. Words, not just colours. | PASS |
| B3 | B1 | Search the list for QA-027, QA-030, QA-025, QA-028. | QA-030 (In transit overdue) and QA-028, QA-029 (they reached baseline + 3 on Dec 14) ARE listed. QA-027 (Arrived late) is NOT listed because it was already posted. QA-025 is not listed (arrived exactly at baseline + 2). | PASS |
| B4 | B1 | Search for any of QA-070 to QA-080. | None are listed (closed orders never alert). | PASS |
| B5 | B1 | Look at QA-093, QA-097 and QA-100. | QA-093 was Arrived late and already posted, so it is hidden on Dec 14 (check it in the Slack message instead). QA-097 listed as In transit overdue. QA-100 NOT listed (not enough history for a baseline). | PASS |
| B6 | B1 | Look at a Partial overdue row (QA-064 to QA-069). | Days = days since the ORDER date. Days over is positive. Status "Partial overdue". | PASS (math right; Days +1 from F1) |
| B7 | B1 | Look at a Long overdue row (QA-052 to QA-059). | Days over is more than 16. Status "Long overdue". | PASS |
| B8 | B1 | Look at the "Last sent" column. | A Central-time date for rows sent this morning (Dec 14, around 8:00 AM). "Not yet" for QA-028 and QA-029 only. | PASS |
| B9 | B1 | Check numbers. | No more than one decimal anywhere. No negative "days over". | FAIL: dashboard rounds to 1 decimal, rule is round down. See F6 |
| B10 | B1 | Resize to phone width (or open on your phone). | The table scrolls sideways; nothing overlaps; buttons still tappable. | PASS |

### C. Admin send time
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| C1 | | Look under the alerts table. | A "send time" picker is visible to you (admin), showing 8:00 AM, plus a Save button. | PASS (visible). Move to top: F7 |
| C2 | C1 | Choose 9:00 AM, press Save. | A green confirmation. After a reload the picker still says 9:00 AM. | PASS (DB 9) |
| C3 | C2 | Set it back to 8:00 AM and Save. Reload. | Shows 8:00 AM. (Claude checks the database value too.) | PASS (DB 8) |
| C4 | | Sign in as a non-admin (purchaser or site staff) and open the dashboard. | No send-time picker and no "Send to Slack" buttons. | PASS |

### D. Other dashboard cards
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| D1 | | Look at "Spend by month". | Bars render, month labels readable. Hover or tap a bar: a tooltip with the amount. | FAIL: first and last labels clipped. See F3 |
| D2 | | Look at "Order units by month". | Bars render with a tooltip. | FAIL: first and last labels clipped. See F3 |
| D3 | | Look at "Weekly usage". | Bars render. The three heaviest weeks are amber. | PASS |
| D4 | | Click the spend / units switch above the Top SKUs list. | The top 5 list re-sorts; bar widths match the numbers. | PASS |
| D5 | | Pick QA-SKU-01 in the SKU filter, press Apply. | Charts and the Top list narrow to that SKU only. | PASS |
| D6 | | Set from-date later than to-date, press Apply. | A clear plain-English message or an empty state. No broken page. | FAIL: empty states fine, but the date boxes allow a from-date after the to-date. See F8 |
| D7 | | Look at "Stock running low" (admin). | Rows for the QA sites with Used, On hand, Last delivery. | BLOCKED: v_stock_levels never created (known gap F31). See F9 |
| D8 | | Look at "Receipt scanner usage this month". | A card renders (a zero is fine). No error. | BLOCKED: ai_usage_log never created (known gap F31). See F9 |

### E. Slack send (this posts to your real channel; do E1 first)
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| E1 | | Press "Send test message". Confirm the popup. | Popup asks first. One short test line appears in Slack. Green message in the page. | PASS |
| E2 | E1 | Claude runs a dry run (no posting). Dean reads the preview. | One message: a New section first with all 45 lines in a table; columns Order, SKU, Supplier, Days Late, Status. No Reminders. | SKIP: superseded by the real 8 AM message |
| E3 | E2 | Press "Send to Slack". Confirm. | The message arrives in Slack as ONE table message, the same lines as the dry run. Aligned columns. Status words: Arrived, In transit, Long overdue, Partial. | PASS (8 AM message, Dec 14) |
| E4 | E3 | Reload the dashboard. | The Arrived late rows (about 14) are gone from the list. In transit, Long overdue and Partial overdue rows stay, with a "Last sent" date and time in Central time. | PASS (seen in B1, B8) |
| E5 | E3 | Press "Send to Slack" again. | Nothing new to send; no second message in Slack. The page says nothing was sent or skips cleanly. | PASS |
| E6 | E3 | The next morning at the set time. | The scheduled job ran (Claude checks `cron.job_run_details`). Nothing new, so no Slack message yet. Reminders only after 3 days. | PASS (log rows 8:00:06 AM Central; hourly job succeeded) |

### F. Phone and look (DESIGN.md)
| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| F1 | | Open the dashboard on a phone. | KPI tiles wrap neatly (two per row), tap targets about 44px, no sideways scroll on the page itself. | PASS |
| F2 | | Tap each KPI tile on the phone. | The list opens under the tiles and scrolls sideways inside its card. | PASS |
| F3 | | Look at colours. | Nothing relies on colour alone; amber and red are always with a word. | PASS (note: amber bars hover text could say Heaviest week) |

## Failed tests (fill in during the run; fixed at the end)
| ID | What Dean saw | Cause | Fix | Re-test |
|---|---|---|---|---|
| F1 (A4) | Days in the KPI lists is one too high at 7:39 PM Central | Dashboard and database both use the UTC date; after 6 PM Central UTC is already tomorrow | Add `sites.timezone` (default America/Chicago). Work out "today" per order in its site's timezone in the dashboard and in the alert view. Dean's rule: use the timezone where the order was placed | A4, B-tests, before and after 6 PM |
| F2 (A5 note) | Closed list shows free-text reasons | Reason is typed text on the order | New table `close_reason_lkp` (integer key). Order history trash can opens a reason dropdown, the pick is saved on the order (`close_reason_id`) and shows in the dashboard Closed list. Decide: does the trash can still delete, or close? | Order history round |
| F3 (D1, D2) | Order units and Spend charts: first and last value labels and month labels are cut off at the card edges (screenshot Dec 14) | Labels at the chart ends overflow the SVG | Inset the plot, anchor first label start and last label end, shorten the month labels | D1, D2 on desktop and phone |
| F4 (new) | Dean wants quick 30 / 60 / 90 day buttons | Only two date boxes today | Toggle next to the dates; the active one is highlighted with a word; updates the date boxes and applies | New test |
| F5 (A8, new) | KPI tiles did not change with the SKU filter | Tiles follow dates only (by design, now reversed) | With a SKU picked, each tile shows that SKU's count big and the all-SKU total small, like 12 /92. State must be per order line for that SKU (a two-line order can have one line arrived and one open), so this needs a line-level view. Closed stays per order | A8 and A2 to A5 with a SKU |
| F6 (B9) | Dashboard alert numbers show one decimal (13.7) | `fv()` in index.html uses toFixed(1); README 7 says alert numbers are rounded down and Slack already does | Round down (Math.floor) for days, baseline and days over in the dashboard alerts table | B9 |
| F7 (C1) | Send time picker sits under the alerts table | With 300 rows it would be far down the page | Move it to the top of the Lead-time alerts card, beside the Send to Slack buttons | C1 |
| F8 (D6) | From date can be later than the to date; page shows empty cards | No min / max on the date boxes | `from` max = the to-date, `to` min = the from-date, `to` max = today in the site's timezone | D6 |
| F9 (D7, D8) | Stock running low and Receipt scanner usage cards do not exist | The database parts were never created: v_stock_levels, stock_alerts_sent, stock alert settings (PROMPTS N), ai_usage_log (J), receipt_scans (K). Security review F31 | Decide: build them now or later. Until then both cards stay hidden and these tests stay BLOCKED | D7, D8 |

## Round 1 result (Dec 14 2026)
40 tests: 31 passed, 6 failed (A4, A8, B9, D1, D2, D6), 2 blocked (D7, D8), 1 skipped (E2). C1 passed with a layout change wanted (F7). Open items: F1 to F9 above.
Suggested fix order: F6 (round down, tiny) > F8 (date limits) > F7 (move picker) > F3 (chart labels) > F4 (30/60/90 toggle) > F1 (site timezone, touches the database and the view) > F5 (SKU-aware tiles, new line-level view) > F2 (close reason table and order history) > F9 (stock and receipt cards, only if wanted).
| F10 (found Dec 14, during F4) | The send time picker flashed 12:00 AM for a split second after pressing 30 / 60 / 90 days | The redraw rebuilt the picker with the first option and filled in the real hour only after the load | Cache the saved hour; show Loading... disabled before the first load; Not available if it cannot be read. PR with README D51 | Press 30 / 60 / 90 several times |
| F3 note | Spend by month labels better but the end labels still touch the line a little (Dean: good enough for now) | Labels sit on top of the line near the ends | Later polish: place end labels above or below the line | D1, D2 |

## Later rounds (not in this sheet yet)
Other pages: Orders, Delivery, Usage, Order history (close order with a reason), Tasks, Sites/QR, Settings, Users. Same method.
