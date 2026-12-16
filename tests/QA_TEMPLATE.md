# QA sheet: [PAGE NAME] ([file].html), round [N]

Copy this file to `tests/QA_SHEET_[PAGE].md` and fill in the blanks in the first 4 sections before the run. Keep the rest of the layout the same so every sheet reads alike.

Written so a NEW chat can run it with no memory of the old one. Tester: Dean. Claude asks ONE test at a time; Dean answers PASS / FAIL (plus what he saw) / SKIP.

Run rules (do not change):
- A failed test does not stop the run unless a later test depends on it (see "Needs").
- Failed tests are collected in the table at the bottom and fixed at the end, then re-run.
- "Claude checks" = Claude runs the SQL with the Supabase tools. Dean never runs SQL.
- Fill the Result column as the run goes and keep a running count.
- Each fix is its own PR: README decision row, `CODE_MAP.md` if a function or table changes, a check in `tests/qa.js`, `npm test` ends `N / N passed`.
- Ask Dean before any database or function change. Explain every migration in plain words (what it is, what it changes).
- Never commit to `main`. Dean merges.
- Time budget: say the target length up front (a short round is about 5 minutes, one test per message).

## 1. Start here (for the new chat)
- Repo: `deanymar/dog-stop-inventory`. Supabase project `mksihwrogjvvldttlovv`.
- Read first: `CLAUDE.md`, `README.md` (section 8 = decision rows, the last one on `main` is [D__]), `CODE_MAP.md`.
- Dean's style: short, informal answers. Honest assessment over encouragement.
- Next migration number: [NNN].
- Hard refresh on Dean's Mac: Cmd+Shift+R.

## 2. What this page does (so expected results are not guessed)
[One paragraph: the page, its cards, its buttons, what it saves, what it does NOT do.]
- Save/check order: [the checks, in the order the page runs them].
- Success message and what happens after: [text].
- Dates and timezone: [which "today" the page uses].
- Hand-offs from other pages (sessionStorage, links): [list or "none"].
- Enter key behaviour: [per card].

## 3. What the database enforces (verified [date])
- [table]: [unique keys, check constraints, generated columns].
- Rounding: [where money is rounded and to how many decimals].
- Case rules: [which text is case-sensitive].
- RLS by role: admin = [ ]; purchaser = [ ]; site_staff = [ ].

## 4. Known risks (flagged BEFORE the run, so they are not a surprise)
1. [Risk, the test ID that checks it, and the decision Dean has to make if it fails.]
2. [...]
3. Anything that posts to Slack or sends an alert: test data there must be removed the same session.

## 5. Test data
- Name every test record with a fixed prefix, e.g. `LOGQA-001`, `LOGQA Supplier X`, `LOGQA-SKU-X`, so cleanup is by prefix.
- Shared fixtures used by this page: [suppliers, SKUs, sites, baselines, seed files in `tests/qa-data/`].
- Money check numbers: [a worked example with the expected totals].
- Cleanup SQL: section 9.

## 6. Tests
Result column: PASS / FAIL / SKIP, with a short note for FAIL. "Claude checks" = Claude runs the SQL.

Standard areas. Use the ones that apply to the page and delete the rest. Keep the letters in order.

- **A. Page load and layout**: loads with no red bar, controls in the expected order, default values, dropdown ends, phone-safe where the page is used on phones.
- **B. Calculations / live values**: the worked example, empty inputs, zero, rounding at the cent boundary (check the stored value too).
- **C. Lines / list items**: add, edit, remove, duplicates, validation messages in plain words, confirmations.
- **D. Saving**: validation order, success message, the record in the database, the child rows, what the page shows afterward.
- **E. Duplicates and rollback**: same key refused, different key allowed, a failed child insert leaves nothing behind.
- **F. Keyboard**: Enter in each box does the right thing.
- **G. Adding on the spot / permissions**: each role sees only its own buttons, and a forbidden action gives a readable message.
- **H. Odd input**: record what happens, Dean decides.
- **I. Hand-off from another page**: values arrive, and are cleared when no longer needed.
- **J. Who can use it**: admin, purchaser, site staff, signed out.
- **K. Timezone and dates**: today's date near midnight, a date in the future, Central vs Pacific.
- **L. Effects elsewhere**: does this create a record that feeds the dashboard, the alerts or Slack? If yes, the test data goes in the cleanup in the same session.
- **M. Phone and look (DESIGN.md)**: narrow width, 44px tap targets, 16px form fields, status shown as a word.

Template for each test:

| ID | Needs | Steps | Expected | Result |
|---|---|---|---|---|
| A1 | | [what Dean does, one action] | [what he should see, in plain words] | |

Tests that need the database say so in Expected: "**Claude checks:** [table, row, values]".

## 7. Failed tests (fill in during the run; fixed at the end)
| ID | What Dean saw | Root cause (Claude) | Proposed fix | Decision needed? | Re-test result |
|---|---|---|---|---|---|

## 8. Round result
- Count: [N] passed, [N] failed, [N] skipped, of [N] tests.
- Fix order (Claude's recommendation, grouped by similar fixes, one PR each):
  1. [ ]
- Decisions Dean still has to make: [ ]

## 9. Cleanup (Claude runs it ONLY after the run, or right away for any test that posts or alerts; ask Dean first)
- Delete in this order (children first): [child tables] -> [parent tables] -> [suppliers / SKUs].
- Use the prefixes from section 5 only. Check the counts before and after.
- Anything that feeds Slack is removed in the same session, not left for the next morning.
- Record here what was kept on purpose (and until when).

## 10. Later rounds
- Re-run only the failed tests and the tests that depend on them. Add a new round section; keep the old results.
