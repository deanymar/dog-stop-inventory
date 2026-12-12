---
description: Triage a request, pick the branch, plan, build, test and document one change (usage - /feature <request>)
argument-hint: <what you want changed>
---
Request: $ARGUMENTS

Follow CONTRIBUTING.md. Read CLAUDE.md, then only the relevant parts of CODE_MAP.md and README (business rules section 7, decisions section 8).

1. **Triage, then show Dean this block before writing code:**
   - Type (CONTRIBUTING section 2) and branch name `<type>/<short-kebab-name>`
   - Where it goes (CONTRIBUTING section 3): files / layer, and why that layer
   - Deploy targets touched: website / database / Edge Function (section 1), and the deploy order (section 5)
   - Decisions affected (D-numbers), risks, open questions
   - Your recommendation if there are options, with the trade-off in one line each
   If the request is really several changes, propose how to split them into separate branches/PRs.
2. **Stop and wait for Dean's OK** if: a database change, an Edge Function change, a changed decision, auth/RLS, or `sitePath()` (QR
   labels) is involved. Otherwise continue.
3. `git switch main && git pull && git switch -c <branch>`. If there are uncommitted changes, stop and ask.
4. Build in small Conventional-Commit commits. Database changes go in `supabase/migrations/NNN_name.sql` with rollback SQL in the
   header; never run them yourself.
5. Add checks to `tests/qa.js`. Run `/check`, then `/docs`.
6. Push the branch and draft the PR description using `.github/pull_request_template.md` (deploy steps + rollback filled in).
   Don't merge. Tell Dean what to deploy manually (in order), what to click-test, and that CI must be green before merging.
