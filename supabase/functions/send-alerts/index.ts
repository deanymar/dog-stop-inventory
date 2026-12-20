/*
 * FILE: supabase/functions/send-alerts/index.ts   (Supabase Edge Function "send-alerts")   [P7 v17, Dec 20 2026]
 * WHAT IT DOES: posts ONE Slack message per recipient with the open lead-time alerts, as tables, in three sections:
 *   New        = never sent to this recipient. Sent now.
 *   Reminders  = still open, last sent REMINDER_DAYS (3) or more days ago. Sent now and logged again.
 *   Old        = still open, sent recently. Listed for reference, not logged.
 * Closed orders (orders.closed_at) are not in v_lead_time_alerts, so they never appear here.
 * The date in the message title uses app_settings.business_timezone (Central if it cannot be read).
 * CHANGE Dec 20 2026: "no arrival yet" (alert_status_lkp row 5) gets its own Slack label, and shows "Long overdue" when more than 14 days late.
 * CALLERS: a signed-in ADMIN (dashboard buttons), or the hourly scheduler with header x-cron-secret = CRON_SECRET.
 * BODY (optional JSON): {} = live.  {"test":true} = one harmless line per recipient.  {"dry_run":true} = preview, posts nothing.
 * SECRETS: SLACK_BOT_TOKEN, CRON_SECRET. SUPABASE_URL and the service key are provided automatically.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const REMINDER_DAYS = 3;
const DAY_MS = 86400000;
const PAGE_SIZE = 1000;
const LONG_OVERDUE_DAYS = 14;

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

type Alert = {
  order_id: number;
  order_number: string;
  sku_id: number;
  sku_code: string;
  supplier_name: string;
  days: number;
  baseline_days: number;
  days_over: number;
  alert_status: string;
};

type Log = { order_id: number; sku_id: number; recipient_id: number; sent_at: string };

// Text status code -> integer id from alert_status_lkp (alert_notifications stores the id).
const statusIds = new Map<string, number>();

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

// Slack wording per alert status code (alert_status_lkp.status_code). An unknown code falls back to "In transit".
const STATUS_LABEL: Record<string, string> = {
  "in transit overdue": "In transit",
  "long overdue": "Long overdue",
  "arrived late": "Arrived",
  "partial overdue": "Partial",
  "no arrival yet": "No arrival yet",
};

// Label for one alert. "no arrival yet" becomes "Long overdue" past LONG_OVERDUE_DAYS past the baseline (README section 7).
function statusLabel(a: Alert): string {
  if (a.alert_status === "no arrival yet" && Number(a.days_over) > LONG_OVERDUE_DAYS) return "Long overdue";
  return STATUS_LABEL[a.alert_status] ?? "In transit";
}

// Whole numbers rounded down, so the message never shows decimals.
const whole = (n: unknown) => Math.floor(Number(n) || 0);
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const padEnd = (s: string, n: number) => s + " ".repeat(Math.max(0, n - s.length));
const padStart = (s: string, n: number) => " ".repeat(Math.max(0, n - s.length)) + s;

// One code block per section, so Slack keeps the columns aligned.
// Columns: Order, SKU, Supplier, Days Late (days past the baseline, rounded down), Status.
function table(rows: Alert[]): string {
  const data = rows.map((a) => ({
    order: cut(String(a.order_number), 16),
    sku: cut(String(a.sku_code), 10),
    supplier: cut(String(a.supplier_name), 18),
    late: String(whole(a.days_over)),
    status: statusLabel(a),
  }));
  const w = {
    order: Math.max(5, ...data.map((r) => r.order.length)),
    sku: Math.max(3, ...data.map((r) => r.sku.length)),
    supplier: Math.max(8, ...data.map((r) => r.supplier.length)),
    late: Math.max(9, ...data.map((r) => r.late.length)),
  };
  const line = (r: { order: string; sku: string; supplier: string; late: string; status: string }) =>
    [
      padEnd(r.order, w.order), padEnd(r.sku, w.sku), padEnd(r.supplier, w.supplier),
      padStart(r.late, w.late), r.status,
    ].join("  ").trimEnd();
  const head = line({ order: "Order", sku: "SKU", supplier: "Supplier", late: "Days Late", status: "Status" });
  return ["```", head, ...data.map(line), "```"].join("\n");
}

// The date in the title is the date in the business timezone (app_settings.business_timezone, migration 011).
function todayIn(tz: string): string {
  try {
    return new Date().toLocaleDateString("en-US", { timeZone: tz, month: "short", day: "numeric", year: "numeric" });
  } catch {
    return new Date().toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric" });
  }
}

// The whole message for one recipient. Sections with nothing in them are left out.
function buildMessage(neu: Alert[], rem: Alert[], old: Alert[], tz: string): string {
  const out = [`*Lead-time alerts, ${todayIn(tz)}*`];
  if (neu.length) out.push("", `*New (${neu.length})*`, table(neu));
  if (rem.length) out.push("", `*Reminders, every ${REMINDER_DAYS} days until closed (${rem.length})*`, table(rem));
  if (old.length) out.push("", `*Still open, sent earlier (${old.length})*`, table(old));
  return out.join("\n");
}

// Reads every page of a query (PostgREST returns at most 1000 rows per call by default).
async function readAll<T>(
  loadPage: (from: number, to: number) => Promise<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await loadPage(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "POST only" });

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

  let body: { test?: boolean; dry_run?: boolean } = {};
  try { body = await req.json(); } catch { body = {}; }
  const mode = body.test ? "test" : body.dry_run ? "dry_run" : "live";
  const posting = mode === "live";
  if (posting && !slackToken) return json(500, { error: "Slack token is not set in Edge Function secrets" });

  const { data: rows, error: recErr } = await admin
    .from("alert_recipients").select("recipient_id,name,slack_channel_id,destination")
    .eq("channel", "slack").eq("is_active", true);
  if (recErr) return json(500, { error: "Could not read alert recipients" });
  const recipients = (rows ?? []).map((r) => ({ id: r.recipient_id as number, channel: (r.slack_channel_id || r.destination) as string }));

  const failures: { order_number: string; error: string }[] = [];

  // Business timezone for the date in the message title. Falls back to Central if it cannot be read.
  const { data: tzRow } = await admin.from("app_settings").select("business_timezone").eq("app_settings_id", 1).maybeSingle();
  const bizTz: string = (tzRow?.business_timezone as string | undefined) || "America/Chicago";

  if (mode === "test") {
    let sent = 0;
    for (const c of recipients) {
      const err = await postToSlack(c.channel, "Test message from the Order Tracker. Nothing to act on.");
      if (err) failures.push({ order_number: "", error: err }); else sent++;
    }
    return json(200, { mode, sent, already_sent: 0, failures });
  }

  let alerts: Alert[];
  let logs: Log[];
  try {
    alerts = await readAll<Alert>((from, to) =>
      admin.from("v_lead_time_alerts")
        .select("order_id,order_number,sku_id,sku_code,supplier_name,days,baseline_days,days_over,alert_status")
        .order("order_number").range(from, to));
    logs = await readAll<Log>((from, to) =>
      admin.from("alert_notifications")
        .select("order_id,sku_id,recipient_id,sent_at").range(from, to));
    const { data: lkp, error: lkpErr } = await admin.from("alert_status_lkp").select("alert_status_id,status_code");
    if (lkpErr) throw new Error("alert_status_lkp: " + lkpErr.message);
    for (const row of lkp ?? []) statusIds.set(row.status_code, row.alert_status_id);
  } catch (e) {
    return json(500, { error: "Could not read alerts or the sent history: " + (e instanceof Error ? e.message : String(e)) });
  }

  // For each order line and recipient: every time it was logged as sent.
  const history = new Map<string, number[]>();
  for (const l of logs) {
    const k = `${l.order_id}-${l.sku_id}-${l.recipient_id}`;
    const list = history.get(k) ?? [];
    list.push(Date.parse(l.sent_at));
    history.set(k, list);
  }

  const now = Date.now();
  let sent = 0;
  let alreadySent = 0;
  const previews: Array<{ channel: string; text: string }> = [];

  for (const c of recipients) {
    const neu: Alert[] = [];
    const rem: Alert[] = [];
    const old: Alert[] = [];

    for (const a of alerts) {
      const times = history.get(`${a.order_id}-${a.sku_id}-${c.id}`);
      if (!times) { neu.push(a); continue; }                 // never sent to this recipient
      const last = Math.max(...times);
      if (now - last >= REMINDER_DAYS * DAY_MS) rem.push(a); else old.push(a);
    }

    alreadySent += old.length;
    if (neu.length + rem.length === 0) continue;             // nothing new or due: post nothing

    const text = buildMessage(neu, rem, old, bizTz);
    if (!posting) { previews.push({ channel: c.channel, text }); sent += neu.length + rem.length; continue; }

    // Check every status has a lookup id BEFORE posting, so a bad code never gets posted without being logged.
    const toLog = [...neu, ...rem].map((a) => ({
      order_id: a.order_id, sku_id: a.sku_id, alert_status_id: statusIds.get(a.alert_status), recipient_id: c.id,
    }));
    if (toLog.some((r) => r.alert_status_id === undefined)) {
      failures.push({ order_number: "", error: "A status has no row in alert_status_lkp; nothing posted" });
      continue;
    }

    const err = await postToSlack(c.channel, text);
    if (err) { failures.push({ order_number: "", error: err }); continue; }

    const { error: insErr } = await admin.from("alert_notifications").insert(toLog);
    if (insErr) failures.push({ order_number: "", error: "Posted, but not recorded (may repeat): " + insErr.message });
    sent += toLog.length;
  }

  return json(200, {
    mode,
    sent,
    already_sent: alreadySent,
    failures,
    ...(mode === "dry_run" ? { preview: previews } : {}),
  });
});
