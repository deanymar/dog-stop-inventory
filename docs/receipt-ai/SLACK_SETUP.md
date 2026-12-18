# Slack receipts: setup and how to change it

WHAT: The steps to let people post receipts in the alert channel, and where to change the settings later.
WHY: Dean wants to change Slack settings without asking Claude each time. Nothing here is a secret. Keys and tokens are never written in this file.
SOURCE: PLAN.md Phase 7; decisions taken 17 Dec 2026 (alert channel, read only on scan.html, task per receipt, morning task list).

## What it does
1. Someone posts a photo or PDF of a receipt in the alert channel.
2. The Slack function saves the file to the private `receipts` bucket and creates a pending receipt.
3. It creates an open task ("review receipt") in Tasks.
4. It replies in the thread: "Receipt saved for review. Total open tasks: N".
5. The receipt is read by AI only when someone opens it on scan.html, not on arrival.
6. Saving the receipt on scan.html closes its task.
7. Each morning, at the alert send hour (set on the dashboard), the channel gets a short list of open tasks.

## Slack app settings (one time)
Open https://api.slack.com/apps and choose the app that posts the alerts.

- **OAuth & Permissions > Bot Token Scopes**: add `files:read`. Already there: `chat:write`, `channels:read`, `groups:read`, `chat:write.public`. We do NOT need `files:write`; the bot only reads uploaded files.
- After adding a scope, click **Reinstall to Workspace** at the top of that page. Scopes do not apply until you do this.
- **Event Subscriptions**: turn on. Under **Subscribe to bot events**, add `file_shared`. Save.
- **Request URL**: set to the `slack-receipt` function address once it is deployed. Slack checks it with a challenge when you save.

## Supabase secrets (one time, never in files or chat)
In Supabase: Edge Functions > Secrets. Add:
- `SLACK_SIGNING_SECRET`: from the app's **Basic Information** page, "Signing Secret".
- `SLACK_BOT_TOKEN`: already set for alerts, so nothing to copy. After the reinstall, open **OAuth & Permissions** and check the Bot User OAuth Token. If it has changed, replace the secret of the same name with the new value. Never paste a token into chat or a file.

## Where to change things later
- **Which channel**: the alert channel setting on the dashboard (no code change).
- **Morning message time**: the alert send hour on the dashboard (no code change).
- **Scopes or events**: Slack app settings, above. Reinstall after any scope change.
- **Function code**: `supabase/functions/slack-receipt/index.ts` in this repo.
- **Task type text**: "review receipt" in `slack-receipt/index.ts`.

## Testing
Post a test photo in the alert channel. Expect a thread reply, a new task on Tasks, and a receipt on scan.html. Remove test rows afterwards (children first, see working-rules.md section 6).
