/*
 * FILE: supabase/functions/morning-tasks/index.ts   (Supabase Edge Function "morning-tasks")
 * [Dec 17 2026] First version, Phase 7.
 * WHAT: posts a short list of open tasks to each active Slack alert channel: how many are open, then one line per task.
 * WHY:  Dean (Dec 17 2026): at the start of each day, the channel should say how many tasks are open and what they are.
 * CALLERS: the hourly scheduler only, with header x-cron-secret = CRON_SECRET. It is called at the same hour as the alerts
 *   (app_settings.alert_send_hour, set on the dashboard; see supabase/cron/morning_tasks_hourly.sql).
 * SECRETS: SLACK_BOT_TOKEN, CRON_SECRET (Supabase secrets). SUPABASE_URL and the service key are provided automatically.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const BOT = Deno.env.get("SLACK_BOT_TOKEN") ?? "";
const CRON = Deno.env.get("CRON_SECRET") ?? "";
const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const LABEL: Record<string, string> = { review_receipt: "Review receipt", log_external_order: "Log order" };
const label = (t: string | null) => LABEL[t ?? ""] ?? String(t ?? "Task").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

async function post(channel: string, text: string) {
  const res = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: { Authorization: `Bearer ${BOT}`, "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ channel, text }),
  });
  const j = await res.json();
  if (!j.ok) console.error("chat.postMessage", j.error);
  return j.ok;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!CRON || req.headers.get("x-cron-secret") !== CRON) return new Response("Forbidden", { status: 403 });

  const ch = await admin.from("alert_recipients").select("slack_channel_id,destination")
    .eq("channel", "slack").eq("is_active", true);
  if (ch.error) return new Response(JSON.stringify({ error: ch.error.message }), { status: 500 });
  const channels = [...new Set((ch.data ?? []).map((r) => (r.slack_channel_id || r.destination) as string))];

  const tasks = await admin.from("pending_tasks").select("task_id,task_type,reference,created_at")
    .eq("status", "open").order("created_at");
  if (tasks.error) return new Response(JSON.stringify({ error: tasks.error.message }), { status: 500 });
  const open = tasks.data ?? [];

  const lines = open.slice(0, 20).map((t) => `• ${label(t.task_type)}: ${t.reference ?? "no reference"}`);
  if (open.length > 20) lines.push(`…and ${open.length - 20} more on the Tasks page`);
  const text = `Open tasks: ${open.length}` + (open.length ? "\n" + lines.join("\n") : "");

  let sent = 0;
  for (const c of channels) if (await post(c, text)) sent++;
  return new Response(JSON.stringify({ ok: true, channels: channels.length, sent, open: open.length }), {
    headers: { "Content-Type": "application/json" },
  });
});
