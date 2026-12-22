# Contributing

How changes are planned, branched, reviewed and shipped for Order Tracker. Written for any engineer picking this up (and for Claude,
which follows it). Start with README.md (what the app is) and CODE_MAP.md (where things live); this file is about **process**.

## 1. The system has three deploy targets

| Target | What lives there | How it ships | Undo |
|---|---|---|---|
| **Website** (GitHub Pages) | `*.html`, `app.js`, `style.css`, `config.js` | Automatically, ~1-10 min after a merge to `main` | `git revert` the merge, push |
| **Database** (Supabase Postgres) | tables, views, functions, triggers, RLS policies | **Manually**: Dean runs the reviewed SQL from `supabase/migrations/` in the SQL editor | A written rollback SQL (in the PR) |
| **Edge Functions** (Supabase) | `supabase/functions/*` (server code, holds secrets) | **Manually**: paste into the dashboard or `supabase functions deploy` | Redeploy the previous version from git |

Merging to `main` only ships the website. Database and function changes in the same PR do nothing until someone deploys them.
That's why the deploy order (section 5) matters.

## 2. Branching model: GitHub Flow

- `main` is **production**. It's always deployable and only changes through a pull request.
- Every change gets a **short-lived branch** off the latest `main`, then a PR, then a squash merge, then the branch is deleted.
- No long-lived `develop` or `staging` branch. With one maintainer and auto-deploy from `main`, it would only add merge work.
  (Revisit if a second developer joins or a staging Supabase project is set up.)

### Branch names: `<type>/<short-kebab-description>`

| Type | Use for | Example |
|---|---|---|
| `feature/` | new user-facing capability | `feature/order-header-editing` |
| `fix/` | something is broken or wrong | `fix/stock-card-negative-values` |
| `db/` | database-only change (migration, view, policy) | `db/003-round-alert-values` |
| `security/` | RLS, grants, auth, secrets, Edge Function hardening | `security/rls-site-staff-usage` |
| `docs/` | documentation only | `docs/contributing-guide` |
| `chore/` | tooling, tests, CI, refactors with no behaviour change | `chore/shared-date-helpers` |
| `hotfix/` | production is broken *now*; smallest possible fix, fast review | `hotfix/login-redirect-loop` |

If one request spans types (e.g. a feature that needs a new column), use the **dominant** type (`feature/`) and include the migration in
the same PR. Split it into separate PRs only when the parts can ship independently.

## 3. Where does a change go?

Use this before writing code. Business logic has a home, and putting it in the wrong layer is the most common mistake here.

| If the change is about... | It goes in | Notes |
|---|---|---|
| Text, layout or behaviour on **one page** | that page's `.html` | Page script ends in `start("<page>", fn)` |
| Something on **every page** (top bar, sign-in, popups, delete flow, helpers) | `app.js` | Globals are shared, so renaming one breaks every page |
| Colours, spacing, print, phone layout | `style.css` | `:root` variables first. Read `DESIGN.md` first; use `/design` |
| Supabase URL / publishable key / idle timeout / username domain | `config.js` | Never a secret |
| **Who may see or change data** | RLS policy, as a migration | Hiding a button is *not* security |
| New table, column, constraint, index | migration in `supabase/migrations/` | Plus RLS + policies for every role |
| Lead-time alert logic | database view `v_lead_time_alerts` | Decision D3; dashboard only displays it |
| Dashboard totals, site stock on hand | browser code (`index.html`, `site.html`) | Decision D11; revisit past ~10k orders |
| Anything needing the secret key, admin rights, or a third-party token | Edge Function | Slack, user management, future Claude API |
| Slack message wording or timing | `send-alerts` Edge Function / its cron | Website changes never affect Slack text |
| Error wording shown to users | `nice()` in `app.js` | Plain English, no raw Postgres errors |
| Anything printed on QR labels (`sitePath()`) | **stop and decide first** | Changing it breaks labels in the field |

When a request contradicts a decision in README section 8 (D1-D42 and later), say so in the PR and add a new decision row rather than
quietly changing behaviour.

## 4. Workflow for one change

1. **Triage.** Classify the request (section 2 type), decide where it goes (section 3), list deploy targets touched (section 1).
2. **Branch.** `git switch main && git pull && git switch -c <type>/<name>`.
3. **Plan.** For anything non-trivial: files to touch, migration SQL, tests to add, risks. In Claude Code, `/feature <request>` does
   steps 1-3 and stops for approval when a database change, a decision change or QR labels are involved.
4. **Build** in small commits (section 6).
5. **Verify.** `cd tests && npm test` (must be `N / N passed`); new behaviour gets a check in `tests/qa.js`; UI changes are looked at
   locally (`npx serve .`) including phone width. In Claude Code: `/check`.
6. **Docs.** Update CODE_MAP.md and the README decision log if anything structural changed (`/docs`).
7. **PR.** Push the branch, open a PR, fill in the short template: What, Depends on, Deploy order (with the rollback if a database or function changes), Checks, Decisions. Keep each part to one or two lines.
8. **CI** (GitHub Actions `QA`) must be green.
9. **Deploy** non-website parts in the order in section 5, then **squash-merge**. GitHub deletes the remote branch automatically
   (repo setting *Automatically delete head branches*, see section 10).
10. **Smoke-test live** (hard reload) and note the result on the PR.
11. **Clean up locally:** `git switch main && git pull && git fetch --prune && git branch -d <branch>`. In Claude Code: `/cleanup`.

## 5. Deploy order for mixed changes (expand -> deploy -> contract)

1. **Database first, additive only**: new tables/columns/views/policies that the *current* live site ignores.
2. **Edge Functions** next, if changed.
3. **Merge the website** last. It now relies on what's already there.
4. **Contract later**, in a separate PR: drop or rename old columns only after the new site has been live and working.

Never ship a migration that breaks the site currently live on `main` (drop/rename/NOT NULL on a column it reads or writes).

## 6. Commits and PR titles

[Conventional Commits](https://www.conventionalcommits.org/) style, imperative mood:
`feat(scan): remember supplier aliases`, `fix(history): export uses filtered rows`, `db: round alert values in v_lead_time_alerts`,
`security(rls): restrict usage_events to assigned sites`, `docs: contributing guide`, `chore(tests): ...`.
Scope = page or area (`scan`, `history`, `dashboard`, `people`, `app`, `rls`, `send-alerts`...). PRs are squash-merged, so the PR title
becomes the commit on `main`. Make it read well.

## 7. Database migrations

- File: `supabase/migrations/NNN_short_name.sql` (next number, zero-padded). One concern per file.
- Header comment: what, why, decision ID, and the **rollback SQL**.
- Idempotent where possible (`if not exists`, `create or replace`).
- Every new table: `alter table ... enable row level security;` plus policies for `admin`, `purchaser`, `site_staff` in the same file.
- Flag destructive statements (`drop`, `truncate`, `delete`, `alter ... type`, `not null` on existing data) in the PR description.
- Dean runs it, then the PR records "Ran in production: <date>".
- Structure only: never data, personal info, or secrets in this folder.

## 8. Hard rules (enforced by review, partly by tests)

- No secrets in the repo, ever. If one is committed, **rotate it**: deleting the file doesn't remove it from history.
- No `alert()` / `confirm()` / `prompt()`; use `ask()` and `msg()`.
- All user or database text into HTML goes through `H()`.
- No direct pushes to `main`. (Recommended GitHub setting: branch protection on `main` requiring a PR and the `QA` check.)
- Pinned CDN versions only; no new third-party scripts without a decision row.

## 9. Hotfixes

Production broken: branch `hotfix/...` from `main`, smallest fix, `npm test`, PR, merge as soon as CI is green, then a follow-up PR
for the proper fix and a test that would have caught it. If the fastest safe option is a revert, revert.

## 10. One-time repository settings (GitHub > Settings)

These live on GitHub, not in git, so a new maintainer has to set them once:

| Setting | Where | Value |
|---|---|---|
| Automatically delete head branches | General > Pull Requests | On (merged branches disappear, so `main` is the only long-lived branch) |
| Allow squash merging | General > Pull Requests | On; turn off merge commits and rebase merging |
| Ruleset `protect-main` | Rules > Rulesets | PR required (0 approvals), status check `test` required, block force pushes, restrict deletions, empty bypass list |
| Pages | Pages | Deploy from branch `main`, root |
