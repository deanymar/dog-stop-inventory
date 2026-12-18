/*
 * FILE: supabase/functions/slack-receipt/index.ts   (Supabase Edge Function "slack-receipt")
 * [Dec 17 2026] First version, Phase 7 (PLAN section 7, Slack intake).
 * [Dec 17 2026] Now listens for channel MESSAGE events (files in a message are receipts; a plain text message gets a short reply). file_shared
 *   is no longer used. Needs the bot scope channels:history (or groups:history for a private channel) and message.channels subscribed.
 * WHAT: Slack "file_shared" event for a receipt posted in an alert channel. Saves the file to the private receipts bucket, creates a
 *       pending receipt (never read by AI here; the read happens only when someone opens it on scan.html), creates an open task
 *       "Review receipt" in pending_tasks, and replies in the thread: "Receipt saved for review. Total open tasks: N".
 * WHY:  Dean (Dec 17 2026): a receipt posted in Slack should show up as a task, and the poster should see the count.
 * SOURCE: Slack Events API (url_verification, event_callback, file_shared, signature v0 with a 5 minute window), Slack Web API
 *       files.info and chat.postMessage, and the same service-role pattern as read-receipt.
 *
 * SECURITY: the request is rejected unless the Slack signature matches SLACK_SIGNING_SECRET. Only channels that are active in
 *       alert_recipients are used. Only JPG, PNG and PDF files under 10 MB are saved. Duplicates are caught by the file hash.
 *       Keep "Verify JWT" OFF for this function (Slack does not send a Supabase login); the signature check replaces it.
 *
 * SECRETS it reads: SLACK_SIGNING_SECRET, SLACK_BOT_TOKEN (Supabase secrets, never in the repo or a chat), SUPABASE_URL and
 *   SUPABASE_SERVICE_ROLE_KEY (provided automatically).
 *
 * ORDER: answer Slack at once (within 3 seconds) and do the work in the background (EdgeRuntime.waitUntil). Slack retries slow replies,
 *   so the file hash also stops a repeat from creating a second receipt.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const SIGNING = Deno.env.get("SLACK_SIGNING_SECRET") ?? "";
const BOT = Deno.env.get("SLACK_BOT_TOKEN") ?? "";
const BUCKET = "receipts";
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES: Record<string, { ext: string; input: string }> = {
  "image/jpeg": { ext: "jpg", input: "jpg" },
  "image/png": { ext: "png", input: "png" },
  "application/pdf": { ext: "pdf", input: "pdf" },
};

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const enc = new TextEncoder();

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function signatureOk(req: Request, raw: string): Promise<boolean> {
  if (!SIGNING) return false;
  const ts = req.headers.get("x-slack-request-timestamp") ?? "";
  const sig = req.headers.get("x-slack-signature") ?? "";
  if (!ts || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(SIGNING), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(`v0:${ts}:${raw}`));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return safeEqual(`v0=${hex}`, sig);
}

async function slackGet(method: string, params: Record<string, string>) {
  const res = await fetch(`https://slack.com/api/${method}?` + new URLSearchParams(params), {
    headers: { Authorization: `Bearer ${BOT}` },
  });
  return res.json();
}

async function postThread(channel: string, thread_ts: string | null, text: string) {
  const body: Record<string, string> = { channel, text };
  if (thread_ts) body.thread_ts = thread_ts;
  const res = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: { Authorization: `Bearer ${BOT}`, "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
  });
  const j = await res.json();
  if (!j.ok) console.error("chat.postMessage", j.error);
}

async function openTaskCount(): Promise<number> {
  const { count } = await admin.from("pending_tasks").select("task_id", { count: "exact", head: true }).eq("status", "open");
  return count ?? 0;
}

async function processFile(fileId: string, channelId: string) {
  const ch = await admin.from("alert_recipients").select("recipient_id")
    .eq("channel", "slack").eq("is_active", true)
    .or(`slack_channel_id.eq.${channelId},destination.eq.${channelId}`).limit(1);
  if (ch.error || !ch.data?.length) return; // not an alert channel: ignore quietly

  const info = await slackGet("files.info", { file: fileId });
  if (!info.ok) { console.error("files.info", info.error); return; }
  const f = info.file;
  const ts = (f.shares?.public?.[channelId]?.[0]?.ts ?? f.shares?.private?.[channelId]?.[0]?.ts ?? null) as string | null;
  const type = TYPES[f.mimetype as string];
  if (!type) { await postThread(channelId, ts, "This file is not a receipt I can save. Use JPG, PNG or PDF."); return; }
  if (Number(f.size) > MAX_BYTES) { await postThread(channelId, ts, "This file is over 10 MB. Save it smaller, or upload it on Scan receipt."); return; }

  const dl = await fetch(f.url_private_download, { headers: { Authorization: `Bearer ${BOT}` } });
  if (!dl.ok) { console.error("download", dl.status); await postThread(channelId, ts, "The receipt could not be saved. Try again."); return; }
  const bytes = new Uint8Array(await dl.arrayBuffer());
  if (bytes.length > MAX_BYTES) { await postThread(channelId, ts, "This file is over 10 MB."); return; }

  const hashBuf = await crypto.subtle.digest("SHA-256", bytes);
  const hash = [...new Uint8Array(hashBuf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const dup = await admin.from("receipts").select("receipt_id").eq("file_hash", hash).maybeSingle();
  if (dup.data) { await postThread(channelId, ts, `This receipt was already saved. Total open tasks: ${await openTaskCount()}`); return; }

  const now = new Date();
  const path = now.getFullYear() + "/" + String(now.getMonth() + 1).padStart(2, "0") + "/" + hash + "." + type.ext;
  const up = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: f.mimetype, upsert: false });
  if (up.error) { console.error("upload", up.error.message); await postThread(channelId, ts, "The receipt could not be saved. Try again."); return; }

  const ins = await admin.from("receipts").insert({
    file_hash: hash, storage_path_original: path, mime_type: f.mimetype, input_type: type.input, source: "slack",
    status: "pending", read_state: "held", slack_channel_id: channelId, slack_ts: ts,
  }).select("receipt_id").single();
  if (ins.error || !ins.data) {
    console.error("receipt insert", ins.error?.message);
    await admin.storage.from(BUCKET).remove([path]);
    await postThread(channelId, ts, "The receipt could not be saved. Try again.");
    return;
  }
  const rid = ins.data.receipt_id as number;

  const task = await admin.from("pending_tasks").insert({ task_type: "review_receipt", reference: `Slack receipt ${rid}`, receipt_id: rid, status: "open" });
  if (task.error) console.error("task insert", task.error.message);

  await postThread(channelId, ts, `Receipt saved for review. Total open tasks: ${await openTaskCount()}`);
}

async function replyText(channelId: string, ts: string) {
  const ch = await admin.from("alert_recipients").select("recipient_id")
    .eq("channel", "slack").eq("is_active", true)
    .or(`slack_channel_id.eq.${channelId},destination.eq.${channelId}`).limit(1);
  if (ch.error || !ch.data?.length) return;
  await postThread(channelId, ts, "Got it. To save a receipt, post a photo or PDF of it here.");
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const raw = await req.text();
  if (!(await signatureOk(req, raw))) return new Response("Bad signature", { status: 401 });

  let body: any;
  try { body = JSON.parse(raw); } catch { return new Response("Bad request", { status: 400 }); }
  if (body.type === "url_verification") {
    return new Response(JSON.stringify({ challenge: body.challenge }), { headers: { "Content-Type": "application/json" } });
  }
  /* Messages posted in the channel. A message with files is a receipt; a plain text message from a person gets a short reply
     (so a test message shows the connection works). Bot messages are ignored, so the replies never loop. */
  if (body.type === "event_callback" && body.event?.type === "message" && !body.event.bot_id && body.event.subtype !== "bot_message") {
    const ev = body.event;
    if (Array.isArray(ev.files) && ev.files.length) {
      for (const f of ev.files) {
        // @ts-ignore EdgeRuntime is provided by the Supabase Edge runtime
        EdgeRuntime.waitUntil(processFile(f.id, ev.channel).catch((e) => console.error("processFile", e)));
      }
    } else if (!ev.subtype && ev.text) {
      // @ts-ignore EdgeRuntime is provided by the Supabase Edge runtime
      EdgeRuntime.waitUntil(replyText(ev.channel, ev.ts).catch((e) => console.error("replyText", e)));
    }
  }
  return new Response("", { status: 200 });
});
