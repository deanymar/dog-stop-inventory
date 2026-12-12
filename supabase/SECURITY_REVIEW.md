# Supabase security review

Started Dec 11 2026 (P6). The review goes one artifact at a time, using sanitized snippets only: structure and code, never keys,
tokens, passwords, `.env` contents, personal data or production rows. Each finding is marked **Confirmed** (seen in the material) or
**Unverified** (can't be judged from the snippets). Nothing is "safe to publish" until the material supports it.

**Rule for this repo:** nothing goes into `supabase/` (schema dump, migrations, functions) until the review step that covers it has
found no secrets or data in it.

## Scope and status

| # | Artifact | What it covers | Status |
|---|---|---|---|
| 1 | Tables + RLS enabled/forced | RLS on every exposed table in `public` | Not started |
| 2 | RLS policies | per role: `admin`, `purchaser`, `site_staff` (site_assignments); `anon` gets nothing | Not started |
| 3 | Grants + default privileges | `anon` / `authenticated` grants on tables, views, sequences, functions | Not started |
| 4 | Functions + triggers | SECURITY DEFINER, `search_path`, EXECUTE grants (`record_login`, delivery-date trigger, alert/stock logic) | Not started |
| 5 | Views | `v_lead_time_alerts`, `v_stock_levels`, others: `security_invoker`? (views bypass RLS by default) | Not started |
| 6 | Edge Function `manage-users` | auth -> admin check order, input validation, CORS, logging, key use | Not started (source in repo) |
| 7 | Edge Function `send-alerts` | same, plus `CRON_SECRET` handling | Not started (source not in repo) |
| 8 | Auth settings | public sign-ups off, password rules, URL config | Not started |
| 9 | Migrations / pending prompts | destructive statements; which PROMPTS.md sections are live | Not started |

## Findings

_None recorded yet._

<!-- Format:
### F1 - <short title>  (Confirmed | Unverified) - <severity: high/medium/low>
Artifact: <#> . What: ... . Why it matters: ... . Fix: ... . Status: open / fixed in <commit or migration>
-->
