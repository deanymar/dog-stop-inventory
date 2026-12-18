# Slack receipts: handoff for a new chat (as of Thu 17 Dec 2026, 8:38 PM Central)

Paste this file into a new chat and say: "Continue the Slack receipts work from this handoff." Nothing secret is in here. Keys and tokens live only in Supabase secrets and the Slack app.

## Goal
A receipt posted in the alert channel should be saved as a pending receipt, create a "Review receipt" task, and get a thread reply: "Receipt saved for review. Total open tasks: N". A plain text message in the channel should get: "Got it. To save a receipt, post a photo or PDF of it here." Each morning, at the alert send hour, the channel should get the open task count and list.

## Where things are
- Repo: `deanymar/dog-stop-inventory`, branch `feature/slack-receipts` (pushed). PR #65 is open into `main` with the Check Slack and delete work; the Slack function changes on this branch are newer than PR #65 and are NOT in it yet.
- Alert channel: Slack ID `C0CKPDZQUJX` (Dean confirmed this is test-channel, the channel the alerts post to). It is stored in `alert_recipients` (name "Slack alerts channel", active).
- Slack app: "InventoryUpdate" (App ID A0CLMBB5CHW). Dashboard alerts already work because they only send messages out (bot token, Web API).
- Supabase project: `mksihwrogjvvldttlovv`.

## What is live
- Migration 023: `pending_tasks.receipt_id` (nullable link to receipts). Applied.
- Migration 024: `grant delete on public.receipts to authenticated`. Applied (row rules still limit delete to admin and purchaser). Committed as a file.
- Edge Function `slack-receipt` (verify_jwt OFF; checks the Slack signature itself). Latest version v3: handles channel `message` events. A message with files is saved as a receipt and creates a task; a plain text message from a person gets the short reply. Bot messages are ignored.
- Edge Function `slack-status` (verify_jwt ON; admin or purchaser only). Read-only checks behind the Check Slack button. Last check showed: signing secret set OK, bot token OK, files:read OK, bot in alert channel OK, no Slack receipt yet.
- scan.html: Check Slack button, admin-only Delete on the waiting list (confirmed first), saving a receipt closes its review task. Tests: 409 / 409.
- tasks.html: receipt tasks show "Review receipt" and open scan.html.

## Not done yet
- `morning-tasks` Edge Function: written (`supabase/functions/morning-tasks/index.ts`), NOT deployed.
- Its schedule: `supabase/cron/morning_tasks_hourly.sql`, NOT run. Needs Dean's approval (deploy and cron are changes to the live project).

## The open problem (Slack does not deliver events)
Symptom: a photo or text posted in the alert channel never reaches `slack-receipt`. The function log shows no requests at all since the Request URL was verified.

Done so far, all checked:
- Socket Mode was ON, which stops Request URL delivery. Turned OFF.
- Event Subscriptions: Enable Events ON, Request URL `https://mksihwrogjvvldttlovv.supabase.co/functions/v1/slack-receipt` shows **Verified**. Bot events: `file_shared` and `message.channels`.
- Bot scopes include `files:read`, `channels:read`, `groups:read`, `chat:write`, `chat:write.public`, and `channels:history` (added; confirm it is still in the list after reinstall).
- App reinstalled after scope changes.
- Slack check says the bot is in the alert channel (conversations.info: is_member true, earlier).
- Dean posted a photo and text in the channel after each change. No requests logged.

Next thing to try: remove the app from the channel (Integrations, then Remove, not the app itself) and add it back with Add an app, then post a plain text message and check the logs.

Other ideas if that fails:
- Check the Slack app's "Event Subscriptions" page for a yellow reinstall notice.
- Check the Basic Information page for any stale value. Only the Signing Secret is used by the function. Never paste any secret into chat.
- Last resort: a new Slack app with the same scopes and events, and a new Request URL, but that means new tokens in Supabase secrets.

Logs: Supabase MCP `query_logs`, source `function_edge_logs` / `function_logs`, search `slack-receipt`. The first working request will appear as `POST | 200 | .../slack-receipt`.

## Rules to keep
- No secrets in files or chat. Dean's last screenshot showed the Verification Token in chat; it is not used by our code. Suggest regenerating it in Slack.
- Database and function deploys need Dean's approval. He approved: migration 023, migration 024, deploy of slack-receipt (twice, the second for message events), and deploy of slack-status.
- Never change `sitePath()`. Never commit to `main`. Dean merges PRs.
- Test rows: the LOGQA/TEST orders (131 to 134) and receipts 1 to 5 exist. Receipt 5 is a read-but-not-saved PNG Dean wants to be able to delete.

## Test checklist (once events work)
1. Plain text in the alert channel: thread reply with the "Got it" text.
2. A PNG or JPG in the channel: thread reply "Receipt saved for review. Total open tasks: N". On Tasks, a "Review receipt" task. On scan.html, a waiting receipt.
3. Post the same file again: "already saved" reply, no second receipt.
4. Save that receipt on scan.html: its task closes.
5. Delete a waiting receipt (admin): confirm, then it is gone with its task.
