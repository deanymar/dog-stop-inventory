---
description: Plan and build one feature on its own branch (usage - /feature <what you want>)
argument-hint: <feature description>
---
Feature: $ARGUMENTS

1. Read CLAUDE.md, then the relevant parts of CODE_MAP.md and README (business rules + decisions). Check whether the feature touches a decision in README section 8.
2. Create a branch `feature/<short-name>` from an up-to-date `main`.
3. Write a short plan: files to change, any database change (as SQL for `supabase/migrations/`, which Dean runs himself), tests to add, and open questions. **Stop and wait for Dean's OK** if the plan includes a database change, a changed decision, or anything that affects printed QR labels.
4. Build it. Add checks to `tests/qa.js`.
5. Run `/check`. Then run `/docs`.
6. Commit with a clear message. Don't push or merge; tell Dean what to click-test and how to merge.
