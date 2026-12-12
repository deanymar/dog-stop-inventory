<!-- Title: Conventional Commits style, e.g. "feat(scan): remember supplier aliases". See CONTRIBUTING.md. -->

## What and why
<!-- One or two sentences. Link the issue if there is one. -->

## Type
- [ ] feature  - [ ] fix  - [ ] db  - [ ] security  - [ ] docs  - [ ] chore  - [ ] hotfix

## Deploy targets touched (CONTRIBUTING.md section 1)
- [ ] Website only (ships on merge)
- [ ] Database: migration file(s): `supabase/migrations/...`
- [ ] Edge Function(s): `supabase/functions/...`

## Deploy steps and order (required if DB or functions are ticked)
<!-- 1. Run 00N_x.sql  2. Deploy send-alerts  3. Merge. Note anything destructive (drop/rename/not null). -->

## Rollback
<!-- How to undo each part. Website: revert this PR. DB: the rollback SQL. Function: redeploy from commit <sha>. -->

## Decisions
- [ ] No README section 8 decision affected
- [ ] Changes or adds a decision: D__ row added to README

## Checks
- [ ] `cd tests && npm test` passes; new behaviour has a check in `tests/qa.js`
- [ ] Looked at it locally, including phone width (UI changes)
- [ ] No secrets, personal data or production rows in the diff
- [ ] New tables have RLS enabled + policies for admin / purchaser / site_staff
- [ ] CODE_MAP.md / README updated (`/docs`)
- [ ] QR address format (`sitePath()`) unchanged, or label reprint planned

## After merge
- [ ] Live smoke test done (hard reload): <!-- what you clicked -->
- [ ] DB migration ran in production on: <!-- date -->
