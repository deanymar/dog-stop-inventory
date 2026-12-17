/*
 * FILE: supabase/functions/read-receipt/index.ts   (Supabase Edge Function "read-receipt")
 * [Dec 16 2026] Lookup errors now return the database message (no file, key or reply content) so a failure can be seen.
 * [Dec 16 2026] Tool fields use plain types (no null unions); Anthropic's error text is returned on a failed call.
 * WHAT: reads ONE held receipt with Claude and returns the order form it found. Nothing is saved to orders here: the page shows the
 *       form to a person, who checks it and saves. Each call is logged in receipt_reads with the real token counts and cost.
 * WHY:  docs/receipt-ai/PLAN.md section 5 and 9, Phase 3. The model does ONE narrow job: copy what is printed into the record_receipt form.
 *       The arithmetic checks, the budget and the limits are plain code here, not the model.
 * SOURCE: Anthropic Messages API (tool use with tool_choice forcing one tool, image and document blocks, usage fields), and the
 *       Supabase Edge Function pattern used by manage-users in this repo [P7, Dec 2026].
 *
 * SECURITY ORDER (do not reorder): 1) caller's token  2) real signed-in user  3) active admin or purchaser  4) AI switch on
 *   5) receipt is pending and held, and file is a JPG, PNG or PDF under 10 MB  6) monthly budget and daily limit  7) only then the call.
 *
 * SECRETS it reads: ANTHROPIC_API_KEY (Supabase secret, never in the repo or a chat), SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
 *   (provided automatically), ALLOWED_ORIGIN (optional, defaults to https://deanymar.github.io). Keep "Verify JWT" ON.
 *
 * ORDER OF WORK FOR ONE RECEIPT: set read_state "queued" -> read the file -> call Claude -> run checks -> if the arithmetic fails badly
 *   and retry is on, call the stronger model once -> log receipt_reads -> set read_state "read" (or "failed") -> return the form.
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

const MAX_BYTES = 10 * 1024 * 1024;
const MEDIA: Record<string, string> = { "image/jpeg": "image/jpeg", "image/png": "image/png", "application/pdf": "application/pdf" };
const PROMPT_VERSION = "v1";
const MAX_OUT = 1500;

/* The form the model must fill in (PLAN.md 5.4, schema v1). Every value may be null when it is not printed. */
const RECORD_TOOL = {
  name: "record_receipt",
  description: "Record what is printed on the receipt, exactly as printed. Never calculate or guess a value.",
  input_schema: {
    type: "object",
    required: ["lines", "confidence"],
    properties: {
      store: { type: "string", description: "The shop or website name" },
      seller: { type: "string", description: "For marketplace orders: the Sold by name" },
      order_number: { type: "string" },
      order_date: { type: "string", description: "YYYY-MM-DD" },
      ship_date: { type: "string", description: "YYYY-MM-DD" },
      card_last4: { type: "string", description: "Last 4 digits of the card only" },
      currency: { type: "string" },
      subtotal: { type: "number" },
      shipping: { type: "number" },
      shipping_discount: { type: "number", description: "Negative number" },
      tax: { type: "number" },
      other_fees: { type: "number" },
      discount_total: { type: "number", description: "Negative number" },
      total: { type: "number" },
      confidence: { type: "string", enum: ["high", "medium", "low"] },
      notes: { type: "string", description: "Anything unclear, cut off or missing, and which field" },
      lines: {
        type: "array",
        items: {
          type: "object",
          required: ["description", "confidence"],
          properties: {
            description: { type: "string", description: "Item name exactly as printed" },
            item_code: { type: "string", description: "SKU, ASIN or UPC printed for this line" },
            quantity: { type: "number" },
            unit_price: { type: "number", description: "Price of ONE unit before tax" },
            line_total: { type: "number" },
            line_discount: { type: "number", description: "Negative number" },
            confidence: { type: "string", enum: ["high", "medium", "low"] },
          },
        },
      },
    },
  },
};

const SYSTEM = `You read purchase receipts and order confirmations for a pet-care business. Your only job is to copy what is printed into the record_receipt tool. Do not explain.
Rules:
1. Copy text exactly as printed. Do not fix spelling, shorten, reword or translate item names.
2. Copy numbers exactly as printed. If a value is not printed or you cannot read it, leave it out and say so in notes. Never guess or calculate a price.
3. unit_price is the price of ONE unit before tax. If only a line total is printed, fill line_total and leave unit_price out.
4. Discounts, coupons and "free shipping" are their own amounts, as negative numbers. Never subtract them from an item price yourself.
5. Copy the printed subtotal, shipping, tax and total exactly as printed, even if they do not add up.
6. Marketplace receipts (Amazon, Walmart, eBay, etc.): store is the website; seller is the "Sold by" name.
7. card_last4 is the last 4 digits of the payment card if printed, else leave it out. Never output a full card number, a person's name or an address.
8. item_code is a printed SKU, item number, ASIN or UPC for that line, else leave it out.
9. Dates as YYYY-MM-DD.
10. confidence is high, medium or low. Use low for anything blurry, cut off or ambiguous, and say which field in notes.`;

type Check = { check: string; ok: boolean; detail: string };
type Form = Record<string, any>;

/* Plain arithmetic on the form. These are the checks the model cannot be trusted to do itself (PLAN.md 5.4). */
function runChecks(f: Form): Check[] {
  const out: Check[] = [];
  const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : null);
  const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;
  const lines: Form[] = Array.isArray(f.lines) ? f.lines : [];

  let lineBad = 0;
  for (const l of lines) {
    const q = num(l.quantity), u = num(l.unit_price), t = num(l.line_total);
    if (q !== null && u !== null && t !== null && !near(q * u, t, 0.011)) lineBad++;
    if (q !== null && q <= 0) lineBad++;
    if (u !== null && (u < 0 || u > 10000)) lineBad++;
  }
  out.push({ check: "lines", ok: lineBad === 0, detail: lineBad ? `${lineBad} line(s) do not add up or have a bad quantity or price` : "lines add up" });

  const sub = num(f.subtotal), disc = num(f.discount_total) ?? 0;
  /* a line with no printed line_total counts as quantity x unit_price (the model leaves line_total out when only the unit price is printed) */
  const lineAmount = (l: Form) => num(l.line_total) ?? ((num(l.quantity) ?? 0) * (num(l.unit_price) ?? 0));
  const linesSum = lines.reduce((a, l) => a + lineAmount(l), 0);
  if (sub !== null) out.push({ check: "subtotal", ok: near(linesSum + disc, sub, 0.02), detail: "lines and discounts against the printed subtotal" });

  const tot = num(f.total);
  if (tot !== null && sub !== null) {
    const parts = sub + (num(f.shipping) ?? 0) + (num(f.shipping_discount) ?? 0) + (num(f.tax) ?? 0) + (num(f.other_fees) ?? 0);
    out.push({ check: "total", ok: near(parts, tot, 0.02), detail: "subtotal, shipping, tax and fees against the printed total" });
  }

  const d = typeof f.order_date === "string" ? f.order_date : null;
  const dateOk = d === null ? true : /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && d <= new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  out.push({ check: "date", ok: dateOk, detail: "order date is real and not in the future" });

  const c = f.card_last4;
  out.push({ check: "card", ok: c == null || /^\d{4}$/.test(String(c)), detail: "card is 4 digits or empty" });
  return out;
}

/* Base64 for large files without stack errors. */
function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/* Call the Messages API with one forced tool. Returns the parsed form and the usage block. */
async function callClaude(model: string, mime: string, b64: string, maxTokens: number, forceTool = true) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("The reader is not set up: ANTHROPIC_API_KEY is missing.");
  const doc = mime === "application/pdf"
    ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: b64 } }
    : { type: "image", source: { type: "base64", media_type: mime, data: b64 } };
  const started = Date.now();
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model, max_tokens: maxTokens,
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      tools: [RECORD_TOOL],
      /* Sonnet 5.5 rejects a forced tool_choice (400), so the retry sends "auto" and still gets the tool from the prompt. */
      tool_choice: forceTool ? { type: "tool", name: "record_receipt" } : { type: "auto" },
      messages: [{ role: "user", content: [doc, { type: "text", text: "Record this receipt." }] }],
    }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const detail = String((body as any)?.error?.message ?? "").slice(0, 200);   /* Anthropic's own message, never the receipt */
    throw new Error(`The reader returned an error (${r.status}).${detail ? " " + detail : ""}`);
  }
  const tool = (body.content || []).find((x: any) => x.type === "tool_use");
  if (!tool) throw new Error("The reader did not return a form.");
  return { form: tool.input as Form, usage: body.usage || {}, latency: Date.now() - started, raw: body };
}

/* Cost from the price table (ai_prices), latest price on or before today. Null when no price is stored. */
async function costOf(model: string, u: Form): Promise<number | null> {
  const today = new Date().toISOString().slice(0, 10);
  const { data } = await admin.from("ai_prices").select("*").eq("model", model).lte("effective_from", today).order("effective_from", { ascending: false }).limit(1);
  const p = data && data[0];
  if (!p) return null;
  const t = (n: unknown) => (typeof n === "number" ? n : 0);
  const c = (t(u.input_tokens) * +p.input_per_mtok + t(u.output_tokens) * +p.output_per_mtok +
    t(u.cache_read_input_tokens) * +p.cache_read_per_mtok + t(u.cache_creation_input_tokens) * +p.cache_write_per_mtok) / 1e6;
  return Math.round(c * 1e6) / 1e6;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "POST only" });
  let receiptId: number | null = null;
  try {
    // 1 and 2: a real signed-in user
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: who, error: whoErr } = await admin.auth.getUser(token);
    if (whoErr || !who?.user) return json(401, { error: "Sign in first." });
    const uid = who.user.id;

    // 3: an active admin or purchaser
    const { data: prof } = await admin.from("profiles").select("role,is_active").eq("user_id", uid).maybeSingle();
    if (!prof || prof.is_active === false || !["admin", "purchaser"].includes(prof.role)) return json(403, { error: "Only an admin or purchaser can read receipts." });

    const body = await req.json().catch(() => ({}));
    receiptId = Number(body.receipt_id);
    if (!Number.isInteger(receiptId) || receiptId <= 0) return json(400, { error: "Say which receipt to read." });

    // 4: the switch and the limits
    const { data: st } = await admin.from("app_settings").select("*").limit(1).maybeSingle();
    if (!st) return json(500, { error: "The AI settings could not be read." });
    if (!st.ai_enabled) return json(409, { error: "AI reading is off. Turn it on in Claude API settings." });

    // 5: the receipt is waiting and its file is allowed
    const { data: rc, error: rcErr } = await admin.from("receipts").select("receipt_id,status,read_state,storage_path_original,mime_type,sender").eq("receipt_id", receiptId).maybeSingle();
    if (rcErr) { console.error("receipt lookup failed: " + rcErr.message); return json(500, { error: "The receipt lookup failed: " + rcErr.message }); }
    if (!rc) return json(404, { error: "That receipt was not found." });
    if (rc.status !== "pending") return json(409, { error: "That receipt is no longer waiting." });
    const mime = MEDIA[rc.mime_type as string];
    if (!mime) return json(415, { error: "Only JPG, PNG or PDF receipts can be read." });

    // 6: the budget (all reads this month) and the daily limit (this person's reads today)
    const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
    const { data: monthRows } = await admin.from("receipt_reads").select("cost_usd").gte("created_at", monthStart.toISOString());
    const spent = (monthRows || []).reduce((a: number, r: any) => a + (+r.cost_usd || 0), 0);
    if (spent >= +st.ai_monthly_budget_usd) return json(429, { error: "This month's AI budget is used up. Raise it in Claude API settings." });
    const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
    const { count: today } = await admin.from("receipts").select("receipt_id", { count: "exact", head: true })
      .eq("sender", rc.sender).gte("created_at", dayStart.toISOString()).eq("read_state", "read");
    if ((today || 0) >= +st.ai_daily_limit_per_user) return json(429, { error: "The daily limit for this person has been reached." });

    // the file itself
    const { data: file, error: dlErr } = await admin.storage.from("receipts").download(rc.storage_path_original as string);
    if (dlErr || !file) return json(500, { error: "The receipt file could not be opened." });
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length > MAX_BYTES) return json(413, { error: "That file is over 10 MB." });

    await admin.from("receipts").update({ read_state: "queued" }).eq("receipt_id", receiptId);

    // the reading, with one retry on the stronger model when the arithmetic fails (decision in PLAN.md 5.1)
    const b64 = toBase64(bytes);
    const first = await callClaude(st.ai_model_default, mime, b64, MAX_OUT);
    const firstChecks = runChecks(first.form);
    const major = firstChecks.filter(c => !c.ok && (c.check === "subtotal" || c.check === "total")).length > 0;
    await logRead(receiptId, st.ai_model_default, false, first, firstChecks);
    if (major && st.ai_retry_on_fail && st.ai_model_retry) {
      const second = await callClaude(st.ai_model_retry, mime, b64, MAX_OUT, false);
      const secondChecks = runChecks(second.form);
      await logRead(receiptId, st.ai_model_retry, true, second, secondChecks);
      await admin.from("receipts").update({ read_state: "read" }).eq("receipt_id", receiptId);
      return json(200, { ok: true, receipt_id: receiptId, model: st.ai_model_retry, prompt_version: PROMPT_VERSION, form: second.form, checks: secondChecks, retried: true });
    }
    await admin.from("receipts").update({ read_state: "read" }).eq("receipt_id", receiptId);
    return json(200, { ok: true, receipt_id: receiptId, model: st.ai_model_default, prompt_version: PROMPT_VERSION, form: first.form, checks: firstChecks, retried: false });
  } catch (e) {
    console.error("read-receipt failed");   /* never log the file, the key or the reply */
    if (receiptId) {
      await admin.from("receipts").update({ read_state: "failed" }).eq("receipt_id", receiptId);
      await admin.from("receipt_reads").insert({ receipt_id: receiptId, model: "unknown", prompt_version: PROMPT_VERSION, error: String((e as Error).message || e).slice(0, 300) });
    }
    return json(500, { error: (e as Error).message || "The receipt could not be read. Enter it by hand." });
  }
});

/* One row per model call, with the real token counts and cost (PLAN.md 8). */
async function logRead(receiptId: number, model: string, isRetry: boolean, r: { usage: Form; latency: number; raw: unknown }, checks: Check[]) {
  await admin.from("receipt_reads").insert({
    receipt_id: receiptId, model, prompt_version: PROMPT_VERSION, is_retry: isRetry,
    input_tokens: r.usage.input_tokens ?? null, output_tokens: r.usage.output_tokens ?? null,
    cache_read_tokens: r.usage.cache_read_input_tokens ?? 0, cache_write_tokens: r.usage.cache_creation_input_tokens ?? 0,
    cost_usd: await costOf(model, r.usage), latency_ms: r.latency, raw_output: r.raw, checks,
  });
}
