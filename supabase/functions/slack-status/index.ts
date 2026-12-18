/*
 * FILE: supabase/functions/slack-status/index.ts   (Supabase Edge Function "slack-status")
 * [Dec 17 2026] First version, Phase 7. Used by the "Check Slack" button on scan.html.
 * WHAT: runs read-only checks on the Slack set-up and returns one OK / FIX line per check, the same shape as the People page Setup check.
 *       It posts NOTHING to Slack. Checks: signing secret set, bot token works, bot has files:read, bot is in the alert channel,
 *       when the last Slack receipt came in, and how many tasks are open.
 * WHY:  Dean (Dec 17 2026): a test button to see whether Slack is connected, without sending a message.
 * CALLERS: a signed-in admin or purchaser (same rule as read-receipt). Keep "Verify JWT" ON.
 * SECRETS it reads: SLACK_BOT_TOKEN, SLACK_SIGNING_SECRET (Supabase secrets, never returned to the page).
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const ORIGIN = Deno.env.get("ALLOWED_ORIGIN") ?? "https://deanymar.github.io";
const cors = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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
const BOT = Deno.env.get("SLACK_BOT_TOKEN") ?? "";
const SIGNING = Deno.env.get("SLACK_SIGNING_SECRET") ?? "";

type Row = { ok: boolean; name: string; hint: string };

async function slack(method: string, params: Record<string, string> = {}) {
  const res = await fetch(`https://slack.com/api/${method}?` + new URLSearchParams(params), {
    headers: { Authorization: `Bearer ${BOT}` },
  });
  return { j: await res.json(), scopes: res.headers.get("x-oauth-scopes") ?? "" };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "POST only" });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who, error: whoErr } = await admin.auth.getUser(token);
  if (whoErr || !who?.user) return json(401, { error: "Sign in first." });
  const { data: prof } = await admin.from("profiles").select("role,is_active").eq("user_id", who.user.id).maybeSingle();
  if (!prof || prof.is_active === false || !["admin", "purchaser"].includes(prof.role)) {
    return json(403, { error: "Only an admin or purchaser can check Slack." });
  }

  const rows: Row[] = [];
  rows.push({ ok: SIGNING.length > 0, name: "Signing secret is set", hint: SIGNING.length ? "" : "Add SLACK_SIGNING_SECRET in Supabase Edge Function secrets." });

  const auth = BOT ? await slack("auth.test") : { j: { ok: false, error: "no_token" }, scopes: "" };
  rows.push({ ok: !!auth.j.ok, name: "Bot token works", hint: auth.j.ok ? "" : `Slack said: ${auth.j.error}. Check SLACK_BOT_TOKEN, or replace it after a reinstall.` });
  const scopes = auth.scopes.split(",").map((s) => s.trim());
  rows.push({ ok: scopes.includes("files:read"), name: "Bot can read files (files:read)", hint: scopes.includes("files:read") ? "" : "Add files:read under OAuth & Permissions, then Reinstall to Workspace." });

  const ch = await admin.from("alert_recipients").select("slack_channel_id,destination,name")
    .eq("channel", "slack").eq("is_active", true).limit(1).maybeSingle();
  const channelId = (ch.data?.slack_channel_id || ch.data?.destination || "") as string;
  if (!channelId) {
    rows.push({ ok: false, name: "Alert channel is set", hint: "No active Slack alert channel on the dashboard." });
  } else {
    const info = await slack("conversations.info", { channel: channelId });
    const member = !!info.j.ok && info.j.channel?.is_member === true;
    rows.push({ ok: member, name: `Bot is in the alert channel (${ch.data?.name ?? channelId})`,
      hint: member ? "" : (info.j.ok ? "Type /invite with the app's name in that channel." : `Slack said: ${info.j.error}.`) });
  }

  const last = await admin.from("receipts").select("created_at").eq("source", "slack").order("created_at", { ascending: false }).limit(1).maybeSingle();
  rows.push({ ok: !!last.data, name: "A receipt has come in from Slack", hint: last.data ? `Last one: ${new Date(last.data.created_at).toLocaleString("en-US", { timeZone: "America/Chicago" })} Central.` : "No Slack receipt yet. Post a photo in the alert channel." });

  const open = await admin.from("pending_tasks").select("task_id", { count: "exact", head: true }).eq("status", "open");
  rows.push({ ok: true, name: `Open tasks: ${open.count ?? 0}`, hint: "" });

  return json(200, { rows });
});
