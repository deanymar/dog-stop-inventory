---
description: Run the test suite and a secrets/house-rules scan before committing
---
1. Run `cd tests && npm install --silent && npm test`. Report the final `N / N passed` line; if anything fails, show the failing checks and fix them before going on.
2. Scan every tracked file (skip `tests/node_modules`) for secrets: `sb_secret_`, `service_role` keys (long `eyJ...` JWTs), `xoxb-`, `xoxp-`, `sk-ant-`, `hooks.slack.com/services/`. Mentions in comments that tell people NOT to do it are fine; real values are a hard stop. Tell Dean to rotate the key, because git history keeps it.
3. Check the diff (`git diff main...HEAD` plus uncommitted changes) against CLAUDE.md "Hard rules": no `alert/confirm/prompt`, user text escaped with `H()`, new tables have RLS, `sitePath()` format unchanged.
4. Say in plain words whether this is safe to merge to `main` (= live site) and what Dean should click-test by hand.
