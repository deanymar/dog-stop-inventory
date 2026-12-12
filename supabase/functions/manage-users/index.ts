/*
 * FILE: supabase/functions/manage-users/index.ts   (Supabase Edge Function "manage-users")
 * Written by hand [Nov 2026, ~Nov 30] after the AI-generated version came back as a PROFILE-ONLY function that demanded a
 * user_id and so failed with "user_id must be a valid UUID" whenever the People page tried to add a brand-new person.
 * Writing it directly removes the guesswork. Deploy it by pasting this file into the dashboard (README, "Deploy manage-users").
 *
 * WHAT IT DOES: three actions, called by people.html with a signed-in ADMIN's login:
 *   create          make a brand-new login (the person does not exist yet, so NO user_id is sent) and its profile row;
 *                   returns {ok:true, user_id:"<new uuid>"}
 *   reset_password  set a new password for an existing user (needs user_id and password)
 *   set_active      turn a login off or on (needs user_id and active); off = a long ban, so they cannot sign in or refresh a session
 *
 * WHY A SERVER FUNCTION: creating logins and changing other people's passwords needs the project's ADMIN key. That key must never be in a
 * browser file (anyone could read it), so it lives here as a protected secret and the function checks the caller first.
 *
 * SECURITY ORDER (do not reorder): 1) read the caller's token  2) confirm it is a real signed-in user  3) confirm that user is an
 * ACTIVE ADMIN in the profiles table  4) only then do any admin work. Every failure returns {error:"plain English"} with a sensible
 * status code. Passwords are never logged or returned.
 *
 * SECRETS / SETTINGS it reads (Edge Functions > Secrets):
 *   SUPABASE_URL                  provided automatically
 *   SUPABASE_SERVICE_ROLE_KEY     provided automatically (the admin key)
 *   ADMIN_KEY   (optional)        if the automatic admin key is missing on your project (new API-key system), add your SECRET key
 *                                 (sb_secret_...) under this name. Never paste it into a chat, a file or GitHub.
 *   ALLOWED_ORIGIN (optional)     website allowed to call this from a browser; defaults to https://deanymar.github.io
 * Keep "Verify JWT" ON (the default) for this function.
 *
 * SOURCES: Supabase docs "Edge Functions" (Deno.serve, CORS for browser calls), supabase-js "auth.admin.createUser / updateUserById /
 * deleteUser / getUser". supabase-js is pinned to 2.45.4 like the website.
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
  Deno.env.get("ADMIN_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const ROLES = ["admin", "purchaser", "site_staff"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const USERNAME = /^[a-z0-9._-]{3,20}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });   // the browser's permission check
  if (req.method !== "POST") return json(405, { error: "POST only" });

  try {
    // ---- 1 and 2: who is calling? -------------------------------------------------------------------------------
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return json(401, { error: "You are not signed in" });
    const { data: who, error: whoErr } = await admin.auth.getUser(token);
    if (whoErr || !who?.user) return json(401, { error: "You are not signed in" });
    const callerId = who.user.id;

    // ---- 3: must be an ACTIVE ADMIN ------------------------------------------------------------------------------
       const {
      data: me,
      error: profileErr
    } = await
    admin.from("profiles").select("role,is_active").eq("user_id", callerId).maybeSingle();
    if (profileErr) {
      console.error("Admin profile lookup failed:", profileErr.code, profileErr.message);
      return
      json(500, {
        error: "Could not verify admin access"
      });
    }
    if (!me || me.role !== "admin" || me.is_active === false) {
      return
      json(403, {
        error: "Admins only"
      });
    }
    if (!me || me.role !== "admin" || me.is_active === false) return json(403, {
      error: "Admins only"
    });

    // ---- 4: what did they ask for? ---------------------------------------------------------------------------------
    let b: any;
    try { b = await req.json(); } catch { return json(400, { error: "The request was not valid JSON" }); }

    // ============================ create =================================================================================
    // NOTE: no user_id comes in. The login does not exist yet; we make it and send its id back.
    if (b.action === "create") {
      const email = String(b.email ?? "").trim().toLowerCase();
      const username = String(b.username ?? "").trim().toLowerCase();
      const password = String(b.password ?? "");
      const first = String(b.first_name ?? "").trim();
      const last = String(b.last_name ?? "").trim();
      const role = String(b.role ?? "");
      const position = b.position ? String(b.position).trim() : null;
      const hired = b.employment_date ? String(b.employment_date) : null;

      if (!/^[^@\s]+@[^@\s]+$/.test(email)) return json(400, { error: "The hidden sign-in address is missing" });
      if (!USERNAME.test(username)) return json(400, { error: "Username must be 3 to 20 lowercase letters, numbers, dots, dashes or underscores" });
      if (password.length < 8) return json(400, { error: "The password must be at least 8 characters" });
      if (!ROLES.includes(role)) return json(400, { error: "Access level must be admin, purchaser or site_staff" });
      if (!first || !last) return json(400, { error: "First and last name are required" });
      if (hired && !DATE.test(hired)) return json(400, { error: "Employment date must look like 2026-11-30" });

      const { data: taken } = await admin.from("profiles").select("user_id").eq("username", username).maybeSingle();
      if (taken) return json(409, { error: "That username is already taken" });

      // The login itself. email_confirm:true = no confirmation email is needed (the address is not a real mailbox).
      const { data: made, error: makeErr } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (makeErr || !made?.user) {
        const m = String(makeErr?.message ?? "");
        if (/already/i.test(m)) return json(409, { error: "A login with that username already exists" });
        if (/email/i.test(m)) return json(400, { error: `Supabase refused the hidden sign-in address (${email}). If it says the email is invalid, change AUTH_DOMAIN in config.js to a domain you own, then try again.` });
        return json(400, { error: "Could not create the login: " + m });
      }
      const newId = made.user.id;

      const { error: profErr } = await admin.from("profiles").insert({
        user_id: newId, username, first_name: first, last_name: last, display_name: `${first} ${last}`,
        position, employment_date: hired, role, is_active: true,
      });
      if (profErr) {
        await admin.auth.admin.deleteUser(newId);   // do not leave a login with no profile behind
        if (profErr.code === "23505") return json(409, { error: "That username is already taken" });
        return json(400, { error: "Could not save the profile: " + profErr.message });
      }
      return json(200, { ok: true, user_id: newId });
    }

    // ============================ reset_password ===========================================================================
    if (b.action === "reset_password") {
      const id = String(b.user_id ?? "");
      const password = String(b.password ?? "");
      if (!UUID.test(id)) return json(400, { error: "user_id must be a valid UUID" });
      if (password.length < 8) return json(400, { error: "The password must be at least 8 characters" });
      const { error } = await admin.auth.admin.updateUserById(id, { password });
      if (error) return json(400, { error: "Could not reset the password: " + error.message });
      return json(200, { ok: true });
    }

    // ============================ set_active ===============================================================================
    if (b.action === "set_active") {
      const id = String(b.user_id ?? "");
      if (!UUID.test(id)) return json(400, { error: "user_id must be a valid UUID" });
      if (typeof b.active !== "boolean") return json(400, { error: "active must be true or false" });
      if (id === callerId && b.active === false) return json(400, { error: "You cannot turn off your own account" });
      const { error: profErr } = await admin.from("profiles").update({ is_active: b.active }).eq("user_id", id);
      if (profErr) return json(400, { error: "Could not update the profile: " + profErr.message });
      const { error: banErr } = await admin.auth.admin.updateUserById(id, { ban_duration: b.active ? "none" : "876000h" });
      if (banErr) return json(400, { error: "Profile updated but the login ban failed: " + banErr.message });
      return json(200, { ok: true });
    }

    return json(400, { error: "Unknown action. Use create, reset_password or set_active" });
  } catch (e) {
    console.error("manage-users failed:", (e as Error)?.message);   // the message only; never the request body (it holds passwords)
    return json(500, { error: "Something went wrong on the server" });
  }
});
