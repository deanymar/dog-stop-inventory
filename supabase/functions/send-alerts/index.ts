/*
 * FILE: supabase/functions/send-alerts/index.ts   (Supabase Edge Function "send-alerts")   [P6, Dec 13 2026]
 * WHY THIS FILE: the deployed send-alerts has no source in the repo (SECURITY_REVIEW F17), so the dashboard's Send buttons and the
 * daily schedule can fail silently. This file is written from PROMPTS.md sections G, G4, L, P and Q. Compare it with the deployed
 * copy before pasting it over the dashboard version. Stock alerts (PROMPTS N and O) are NOT in this file yet.
 *
 * WHAT IT DOES: posts each lead-time alert (view v_lead_time_alerts) to every active Slack recipient, once.
 *   Body (JSON, all optional):  {}  = live.   {"test":true} = one harmless line per recipient.   {"dry_run":true} = count only.
 *   Callers: a signed-in ADMIN (dashboard buttons) OR the daily scheduler with header x-cron-secret equal to CRON_SECRET.
 * DEDUPE: a row in alert_notifications for (order_id, sku_id, recipient_id) means "already posted", whatever its status.
 *   So an in-transit alert posted earlier is NOT posted again when the same order arrives late.
 * ANSWER (fixed shape, PROMPTS L): {mode, sent, already_sent, failures:[{order_number, error}]}. The Slack token is never returned or logged.
 *
 * SECRETS (Edge Functions > Secrets): SLACK_BOT_TOKEN, CRON_SECRET. SUPABASE_URL and the service key are provided automatically
 *   (ADMIN_KEY is used first when set, as in manage-users). Keep "Verify JWT" ON. The scheduler sends the anon key as a
 *   Bearer token to pass that check (see supabase/cron/send_alerts_daily.sql).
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
  Deno.env.get("ADMIN_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const slackToken = Deno.env.get("SLACK_BOT_TOKEN") ?? "";
const cronSecret = Deno.env.get("CRON_SECRET") ?? "";

// Slack's chat.postMessage. Returns null on success, or Slack's error text.
async function postToSlack(channel: string, text: string): Promise<string | null> {
  const res = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: { Authorization: `Bearer ${slackToken}`, "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ channel, text }),
  });
  const j = await res.json().catch(() => ({ ok: false, error: "unreadable reply from Slack" }));
  return j.ok ? null : String(j.error ?? "unknown error");
}

// Whole numbers rounded down (PROMPTS O and Q).
const whole = (n: unknown) => Math.floor(Number(n) || 0);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "POST only" });

  // 1) Who is calling? The scheduler proves itself with the secret header; anyone else must be an ACTIVE ADMIN.
  const isCron = cronSecret.length > 0 && req.headers.get("x-cron-secret") === cronSecret;
  if (!isCron) {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return json(401, { error: "Sign in first" });
    const { data: who, error: whoErr } = await admin.auth.getUser(token);
    if (whoErr || !who?.user) return json(401, { error: "Sign in again" });
    const { data: me } = await admin
      .from("profiles").select("role,is_active").eq("user_id", who.user.id).maybeSingle();
    if (!me || me.role !== "admin" || me.is_active !== true) return json(403, { error: "Admins only" });
  }

  // 2) Which mode? Empty body is fine (the scheduler sends none).
  let body: { test?: boolean; dry_run?: boolean } = {};
  try { body = await req.json(); } catch { body = {}; }
  const mode = body.test ? "test" : body.dry_run ? "dry_run" : "live";
  const posting = mode !== "dry_run";
  if (posting && !slackToken) return json(500, { error: "Slack token is not set in Edge Function secrets" });

  // 3) Who receives? Every active Slack recipient. Channel ID wins over the destination text.
  const { data: rows, error: recErr } = await admin
    .from("alert_recipients").select("recipient_id,name,slack_channel_id,destination")
    .eq("channel", "slack").eq("is_active", true);
  if (recErr) return json(500, { error: "Could not read alert recipients" });
  const recipients = (rows ?? []).map((r) => ({ id: r.recipient_id as number, channel: (r.slack_channel_id || r.destination) as string }));

  const failures: { order_number: string; error: string }[] = [];
  let sent = 0;
  let alreadySent = 0;

  // 4a) Test mode: one harmless line per recipient, nothing recorded.
  if (mode === "test") {
    for (const c of recipients) {
      const err = await postToSlack(c.channel, "Test message from the Order Tracker. Nothing to act on.");
      if (err) failures.push({ order_number: "", error: err }); else sent++;
    }
    return json(200, { mode, sent, already_sent: 0, failures });
  }

  // 4b) Lead-time alerts, and what was already posted.
  const { data: alerts, error: alErr } = await admin
    .from("v_lead_time_alerts")
    .select("order_id,order_number,sku_id,sku_code,supplier_name,days,baseline_days,days_over,alert_status");
  if (alErr) return json(500, { error: "Could not read the lead-time alerts" });
  const { data: done, error: doneErr } = await admin
    .from("alert_notifications").select("order_id,sku_id,recipient_id");
  if (doneErr) return json(500, { error: "Could not read the sent history" });

  const seen = new Set((done ?? []).map((d) => `${d.order_id}-${d.sku_id}-${d.recipient_id}`));

  for (const a of alerts ?? []) {
    const text = `Order ${a.order_number}: ${a.sku_code} from ${a.supplier_name}; ` +
      `${whole(a.days)} days, baseline ${whole(a.baseline_days)} days, ${whole(a.days_over)} days over.`;
    for (const c of recipients) {
      const k = `${a.order_id}-${a.sku_id}-${c.id}`;
      if (seen.has(k)) { alreadySent++; continue; }
      if (!posting) { sent++; continue; }            // dry run: count only
      const err = await postToSlack(c.channel, text);
      if (err) { failures.push({ order_number: a.order_number, error: err }); continue; }
      // Record only after Slack said ok, so a failed post is retried next time.
      const { error: insErr } = await admin.from("alert_notifications").insert({
        order_id: a.order_id, sku_id: a.sku_id, alert_status: a.alert_status, recipient_id: c.id,
      });
      if (insErr) failures.push({ order_number: a.order_number, error: "Posted, but not recorded (may post again): " + insErr.message });
      else seen.add(k);
      sent++;
    }
  }

  return json(200, { mode, sent, already_sent: alreadySent, failures });
});
