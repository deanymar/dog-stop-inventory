---
description: Production is broken - smallest safe fix on a hotfix branch (usage - /hotfix <what is broken>)
argument-hint: <symptom>
---
Symptom: $ARGUMENTS

1. Check CODE_MAP.md section 6 (symptom -> cause) first. Say the most likely cause and how you'll confirm it.
2. If a recent merge caused it and reverting is safe, recommend `git revert` of that merge as the fastest fix.
3. Otherwise: `git switch main && git pull && git switch -c hotfix/<name>`, make the smallest change that fixes it, run the tests,
   push, draft the PR (type: hotfix, rollback filled in).
4. List the follow-up: proper fix + a `tests/qa.js` check that would have caught it.
