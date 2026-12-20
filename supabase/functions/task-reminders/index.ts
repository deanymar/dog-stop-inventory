/*
 * FILE: supabase/functions/task-reminders/index.ts   (Supabase Edge Function "task-reminders")   [Dec 20 2026, first version]
 * WHAT IT DOES: posts ONE Slack message to each active alert channel listing the open pending_tasks. Posts nothing when no task is open.
 * WHEN: called by the cron job task-reminders-hourly, which only fires at app_settings.alert_send_hour (business timezone),
 *       i.e. the same time as the lead-time alerts. Repeats every day until the tasks are closed.
 * CALLERS: the cron job only (header x-cron-secret = CRON_SECRET).
 * BODY (optional JSON): {} = live.  {"dry_run":true} = build the message and return it, posts nothing.
 * SECRETS: SLACK_BOT_TOKEN, CRON_SECRET. SUPABASE_URL and the service key are provided automatically.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const ORIGIN = Deno.env.get("ALLOWED_ORIGIN") ?? "https://deanymar.github.io";
const cors = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const slackToken = Deno.env.get("SLACK_BOT_TOKEN") ?? "";
const cronSecret = Deno.env.get("CRON_SECRET") ?? "";

async function postToSlack(channel: string, text: string): Promise<string | null> {
  const res = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: { Authorization: `Bearer ${slackToken}`, "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ channel, text }),
  });
  const j = await res.json().catch(() => ({ ok: false, error: "unreadable reply from Slack" }));
  return j.ok ? null : String(j.error ?? "unknown error");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "POST only" });
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) return json(401, { error: "Cron only" });

  let body: { dry_run?: boolean } = {};
  try { body = await req.json(); } catch { body = {}; }
  const dryRun = body.dry_run === true;

  const { data: tasks, error: taskErr } = await admin
    .from("pending_tasks").select("task_id,task_type,reference,created_at")
    .eq("status", "open").order("created_at", { ascending: true });
  if (taskErr) return json(500, { error: "Could not read tasks: " + taskErr.message });
  if (!tasks || tasks.length === 0) return json(200, { posted: false, open: 0 });

  const { data: tzRow } = await admin.from("app_settings").select("business_timezone").eq("app_settings_id", 1).maybeSingle();
  const tz: string = (tzRow?.business_timezone as string | undefined) || "America/Chicago";
  const today = new Date().toLocaleDateString("en-US", { timeZone: tz, month: "short", day: "numeric", year: "numeric" });

  const lines = tasks.map((t) => {
    const since = new Date(t.created_at as string).toLocaleDateString("en-US", { timeZone: tz, month: "short", day: "numeric" });
    return `• ${t.reference ?? "task " + t.task_id} (${t.task_type}), open since ${since}`;
  });
  const text = [`*Open tasks, ${today}: ${tasks.length}*`, ...lines].join("\n");

  const { data: recips, error: recErr } = await admin
    .from("alert_recipients").select("slack_channel_id,destination")
    .eq("channel", "slack").eq("is_active", true);
  if (recErr) return json(500, { error: "Could not read alert recipients" });
  const channels = (recips ?? []).map((r) => (r.slack_channel_id || r.destination) as string);

  if (dryRun) return json(200, { dry_run: true, open: tasks.length, channels: channels.length, preview: text });

  const failures: string[] = [];
  for (const ch of channels) {
    const err = await postToSlack(ch, text);
    if (err) failures.push(err);
  }
  return json(200, { posted: failures.length === 0, open: tasks.length, failures });
});
