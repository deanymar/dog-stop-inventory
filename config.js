/*
 * FILE: config.js - the ONLY file you edit to point the site at a different Supabase project.
 * Loaded before app.js on every page. [P2, ~Nov 17 2026]
 *
 * SUPABASE_URL  = Project URL. Supabase dashboard > Project Settings > API (or the Connect button).
 * SUPABASE_KEY  = the PUBLISHABLE key (starts sb_publishable_). It is safe in a public GitHub repo ONLY
 *                 because Row Level Security is switched on for every table.
 *                 SOURCE: your Supabase API Keys page: "Publishable keys can be safely shared publicly".
 *
 * NEVER put the SECRET key (sb_secret_...) or a Slack/Anthropic token here or in any file in this repo.
 * Those belong in Supabase Edge Function secrets only (see README, Slack section).
 */
window.CONFIG = {
  SUPABASE_URL: "https://mksihwrogjvvldttlovv.supabase.co",
  SUPABASE_KEY: "sb_publishable_bXQ_cGcUh37nobeForSGxg_26WTgJsG",
  /* AUTH_DOMAIN [P5, ~Nov 21 2026]: people sign in with a USERNAME, but Supabase only understands email logins
   * (no native username login; confirmed in Supabase's own GitHub discussions and community write-ups, Nov 21).
   * So the app quietly turns "maria" into maria@<this domain> when creating an account and when signing in.
   * Nobody ever sees or types this address and no email is ever sent to it.
   * ".invalid" is a reserved name that can never be a real website (RFC 2606), so a reset email can never reach a stranger.
   * RISK: Supabase might refuse an address on a made-up domain. The first test is creating one account in People.
   * If it refuses, change this to a domain YOU own, then create the accounts again. Never use gmail.com or similar. */
  AUTH_DOMAIN: "staff.dogstop.invalid",
  /* IDLE_MINUTES [P5, Nov 25 2026]: automatic sign-out after this many minutes with no mouse, keyboard, touch or scroll activity.
   * WHY: a shared or unattended computer (a shop counter, a phone left on a desk) stays signed in for days by default. This is a
   * browser-side convenience layer; the real protection is still the database rules. Set 0 to turn it off. */
  IDLE_MINUTES: 60,
  /* MAIN_APP_URL [P9, Dec 27 2026]: the Google Apps Script web app that is the main page of the bigger app. Shown as "Main app"
   * in the header menu on every page (app.js). It is an address, not a secret: anyone who has it can open the page, so keep access control inside that app. */
  MAIN_APP_URL: "https://script.google.com/macros/s/AKfycbwcfOPNPrIBxcYKXiP99t0BGI1UzpeJ1qxRjG-fQoUBBzKkE3Y1ArnfQ1fmhUcakkdb/exec"
};
