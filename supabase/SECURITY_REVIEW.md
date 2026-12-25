# Supabase security review

Started Dec 11 2026 (P6). The review went one artifact at a time, using sanitized snippets only: structure and code, never keys,
tokens, passwords, `.env` contents, personal data or production rows. Each finding is marked **Confirmed** (seen in the material) or
**Unverified** (can't be judged from the snippets). Nothing is "safe to publish" until the material supports it.

**Rule for this repo:** nothing goes into `supabase/` (schema dump, migrations, functions) until the review step that covers it has
found no secrets or data in it. Staff names and usernames count as data.

## Scope and status

| # | Artifact | What it covers | Status (Dec 11 2026) |
|---|---|---|---|
| 1 | Tables + RLS enabled | RLS on every table in `public` | **Pass.** All 14 tables have RLS on |
| 2 | RLS policies | per role: `admin`, `purchaser`, `site_staff`; `anon` gets nothing | **Pass** with F1-F3 (F2, F3 fixed in 003, 005) |
| 3 | Grants + default privileges | `anon` / `authenticated` grants, defaults, exposed schemas | **Done.** F9, F11 fixed (001). Exposed schemas are `graphql_public,public`, so `private` is not exposed |
| 4 | Functions + triggers | SECURITY DEFINER, `search_path`, EXECUTE grants | **Pass** with F4, F5, F7, F8, F12 (F4, F5, F8 fixed in 002, 004) |
| 5 | Views | all 5 views `security_invoker=true`, no anon grants, no write grants | **Pass** |
| 6 | Edge Function `manage-users` | auth order, validation, CORS, logging, key use | **Reviewed (deployed code).** F13-F16 open. Deployed code may differ from the repo copy: compare |
| 7 | Edge Function `send-alerts` | auth, secrets, Slack handling | **Reviewed (deployed code).** F17-F20 open. Source is not in the repo yet |
| 8 | Auth settings | sign-ups, passwords, providers, URLs, rate limits | **Reviewed.** F21, F23, F24 fixed in the dashboard. F22, F25-F27 open |
| 9 | Table structure | constraints, defaults, indexes, scheduler | **Reviewed.** F29-F32 open or pending |
| - | Storage | buckets | No buckets exist. `storage` default privileges are wide, so revisit before any file upload feature |

No secrets, keys or tokens were seen in any pasted material. That says nothing about material not reviewed: the full schema dump,
git history, and any function not listed above.

## Findings

Severity is a judgement. **Status:** fixed (with the file or setting), open, decision, or info.

### Fixed
| ID | Finding | Sev | Fixed by |
|---|---|---|---|
| F2 | Purchasers had no `usage_events` policy, so usage looked empty and stock was overstated for them | medium | `003` (Dean tested Dec 11: passed) |
| F3 | Site staff could only add usage/delivery rows, not fix mistakes | low | `005`, own entries for 24h (Dean tested Dec 11: passed) |
| F4 | Role checks ignored `is_active`; a deactivated user kept access up to 1h | medium | `004` |
| F5 | `dashboard_*` functions executable by PUBLIC | low | `002`. Unbounded date range still open (see F7) |
| F6 | Views bypassing RLS | - | Not an issue: all views are `security_invoker` |
| F8 | `record_login` had `search_path=public` | nit | `004` |
| F9 | Excess TRUNCATE/REFERENCES/TRIGGER/MAINTAIN grants | low-med | `001`, verified |
| F11 | Default privileges repeated F9 for new tables | low | `001`, verified. New tables need explicit grants |
| F21 | Public sign-up was ON (README says off) | medium | Dashboard: sign-up turned off Dec 11 |
| F23 | Minimum password length 6 (docs say 8) | low-med | Dashboard: set to 8 Dec 11 |
| F24 | Magic links / email OTP on but unused | low-med | Dashboard: turned off Dec 11 |
| F28 | Audit columns defaulted to `auth.uid()` but RLS did not enforce them for site staff | low | `005` (site staff only; admin and purchaser unchanged) |

### Open: fix soon
| ID | Finding | Sev | Plan |
|---|---|---|---|
| F29 | View `v_lead_time_alerts` ran as its creator (SECURITY DEFINER), so any signed-in user could read every alert and supplier name. Other views already run as the caller | med | **Fix in migration 027** (`security_invoker = true`). Closed once Dean runs it and the advisor clears |
| F17 | Deployed `send-alerts` differs from the docs: no admin-user path, no `CRON_SECRET`, no stock alerts, no rounding. Dashboard Send buttons probably fail; nothing schedules it (pg_cron not enabled) | medium | Reconcile code with the docs; accept an admin JWT and check the role; never put the secret key in the browser; commit source to `supabase/functions/send-alerts/` |
| F13 | `manage-users` `set_active` can half-apply (profile off, ban fails). F4 limits the harm | medium | Make both steps succeed or report which failed |
| F18 | Failed insert after a successful Slack post causes repeat Slack messages; no logging | low-med | Insert first or record before posting; add logging |
| F22 | "Require current password when updating" is off. Turning it on without a page change breaks Change password (seen Dec 11) | med-low | **Fixed in code; closed once the setting is on and the live test passes.** Account page now sends `current_password` (branch `feature/admin-chosen-temp-password`, D44). After the deploy: turn the setting on, test right / wrong / empty current password |
| F27 | Captcha off; usernames guessable (AUTH_DOMAIN is public); about 360 guesses/hour/IP | low-med | Add captcha (needs site change) |
| F26 | Server-side session limits are paid-plan only; only the browser 60-min idle timer exists | low | Accept or upgrade |

### Open: tidy when convenient
| ID | Finding | Sev |
|---|---|---|
| F14 | `manage-users` imports from esm.sh while holding the admin key; prefer `npm:` | low |
| F15 | No audit trail of which admin did what; any admin can create admins or reset admin passwords | low |
| F16 | Hidden email not validated against the username; function enforces only an 8-char password | nit |
| F19 | Slack text not escaped (`<!channel>`, links) | low |
| F20 | `send-alerts` pinned to `@supabase/server@0`; GET triggers sends; default CORS | nit |
| F12 | Arrival-date rule is enforced on the inventory side only, not if `orders.order_date` changes later | low/info |
| F29 | Foreign keys `ON DELETE SET NULL` on NOT NULL columns: deleting an in-use supplier, site or SKU gives a confusing 23502 error | low |
| F7 | `dashboard_*` functions are probably unused; search the repo, then drop them or bound the range | low |
| F30 | `suppliers.name` not unique (README says it is). Fixed in `006` (run Dec 11) | low |
| F32 | Missing lookup indexes. Added in `006` (run Dec 11) | info |

### Decisions and notes
| ID | Item |
|---|---|
| F1 | Site staff can read `order_lines` cost columns. **Decision (Dean, Dec 11): leave for now**, roadmap item "hide costs from site staff" (needs page changes plus a view) |
| F10 | PROMPTS sections N and Q were never applied |
| F25 | Leaked-password protection is paid-plan only |
| F31 | The app expects database parts that do not exist: J (ai_usage_log), K (receipt_scans, item_aliases, supplier_aliases), N (v_stock_levels, stock_alerts_sent, stock alert settings), P (automatic schedule), Q (rounding), S3 (security_log). C, D, E, G, I are live. L and O: the deployed function differs. Build or retire each |

## Dashboard settings recorded (Dec 11 2026)
Public sign-up off. Anonymous sign-ins off. Only the Email provider enabled. Confirm email on. Secure email change on. Minimum password
length 8. Magic links and email OTP off. Refresh-token reuse detection on. Site URL and the single redirect URL are the GitHub Pages
address. Rate limits at defaults. After changing sign-up, the People page "Add person" must still work (it goes through `manage-users`).

## Verified
Dean tested on Dec 11 2026 (test accounts, three checks: purchaser stock includes usage, a deactivated user loses access, site staff can add, edit and delete their own entries): all passed. He reported "passed" without per-check detail.

## Still to verify
- That the `006` indexes and the unique supplier name rule exist (reported run, not re-queried).
- Per-function ACL on the `dashboard_*` functions after `002`.
- F22 is open again: Dean switched "Require current password when updating" on to test, the Account page has no field for it, so it was switched back off. It goes on once the page asks for the current password.
- F22 [Dec 11 2026]: the Account page now asks for the current password (code merged = fixed in code). Still to do by Dean after the Pages deploy: switch the setting on, then run the three-way live test (right, wrong, empty). If any result is off, switch it off and report: fallback options are a direct `PUT /auth/v1/user` or upgrading supabase-js.

- Dec 13 2026 (alerts): `alert_lines_sent()` and `set_alert_send_hour()` are SECURITY DEFINER. `alert_lines_sent` returns only ids and a timestamp, granted to authenticated only. `set_alert_send_hour` checks for an active admin. `close_order()` checks admin or purchaser. `v_order_status` and `v_lead_time_alerts` are security_invoker, so RLS applies. Open advisor items: `public.record_login()` is executable by authenticated (not created by this project; check its owner), and leaked-password protection is off (Dean to switch on).
- Dec 14 2026 (business timezone, migration 011): `get_business_timezone()` is SECURITY DEFINER, returns only a timezone name, granted to authenticated only (site staff cannot read `app_settings`, so this avoids widening that table). `set_business_timezone()` is SECURITY DEFINER, active admins only, refuses names that are not real timezones. `is_valid_timezone()` is a plain read of `pg_timezone_names`, used by a CHECK on the column. Expect the advisor to list the two definer functions as executable by signed-in users: intended.
- Dec 14 2026 (migration 012): `v_order_line_state` is a read-only view with `security_invoker = true`, so a caller sees only the order, line and delivery rows their own RLS allows. SELECT granted to authenticated and service_role, nothing to anon. No function, no write path.
- Dec 14 2026 (migration 013): `close_reason_lkp` has RLS on with one read policy for signed-in users and SELECT-only grants (nobody can change the list from the app; admins edit it in SQL). `close_order(bigint, integer)` replaces the old free-text version: SECURITY DEFINER, `search_path = ''`, active admins and purchasers only, the reason must be an active row in the list, closes only an order that is still open, never deletes. Executable by signed-in users only (revoked from public and anon). Site staff cannot close orders.
- Dec 14 2026 (migration 014): drops `orders.close_reason` text; `v_order_status` and `v_order_line_state` re-created with `security_invoker = true` (unchanged) and now join `close_reason_lkp`; `close_order(bigint, integer)` re-created with the same rules (active admins and purchasers, `search_path = ''`, no execute for anon or public). Grants re-stated on both views. Refuses to run if any order has reason text without an id.

- Dec 25 2026 (migration 028, supply requests): `create_supply_request(bigint, date, text, jsonb)` is SECURITY DEFINER because site staff may not insert `pending_tasks` directly. It checks the caller is admin, purchaser, or site staff assigned to the site, and that at least one line exists. EXECUTE is revoked from public and anon, granted to authenticated. `mark_supply_request_ordered()` (trigger on `pending_tasks`) is SECURITY DEFINER and only updates `supply_requests.status_id` to Ordered when a task with a request is marked done. RLS is on for `supply_requests`, `supply_request_lines` and `supply_request_status_lkp`; anon has no grants. Claim on tasks uses the existing purchaser policy with `claimed_by is null` in the update. To check after deploy: site staff cannot read another site's requests; a non-assigned site id is refused by the function.

## Next
Send-alerts source into the repo, `manage-users` compared with the deployed copy, Account page current-password step, schema dump
into `supabase/schema.sql` (check for names and usernames first), then close F13-F22. Roadmap in README section 12.
