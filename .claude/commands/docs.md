---
description: Update CODE_MAP.md and the README decision log to match the code changes on this branch
---
Look at `git diff main...HEAD` (and uncommitted changes). Then:
1. `CODE_MAP.md`: update section 2 (responsibilities), 3 (page -> table), 4 (data flows) and 6 (symptoms) where the change affects them. Regenerate the section 8 function index (lines starting with `function`, `async function`, `const`, `let` at top level in each page/app.js) and update its date.
2. `README.md`: if a design decision was made, add the next `D<n>` row to section 8 (When / Decision / Why) in the same voice as the existing rows. Update sections 4, 6, 11 or 12 if files, tables, known issues or the roadmap changed.
3. New or heavily changed files must have the WHAT / WHY / SOURCE header comment with a `[P6, <month> 2026]` tag.
Keep edits minimal: don't rewrite sections that are still accurate. Show a short summary of what changed.
