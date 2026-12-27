/*
 * FILE: app.js  (shared code loaded by EVERY page)
 * ---------------------------------------------------------------------------
 * WHAT: everything the pages have in common: the top bar, the Supabase client,
 *   small helpers, plain-English error messages, the delete flow, the on-screen
 *   confirmation window, sign-in, and start(), which boots each page.
 * WHY A SHARED FILE [P4]: you asked for one html file per tab. Copying this code
 *   into eight files would let them drift apart, so it lives here once.
 * LOAD ORDER (matters): supabase-js CDN -> config.js -> app.js -> the page's own
 *   <script>. Pages call start(), Q(), W() etc., so app.js must come first.
 * GLOBALS pages rely on: sb, S, role, $, H, opt, money, today, skuName, I, msg,
 *   Q, W, D, ask, bindDel, refresh, badge, loadData, start, EDIT, TRASH, UNITS,
 *   sitePath. Top-level const/let in one classic script are visible to the next.
 * SECURITY: only the publishable key is used here. Real protection is Row Level
 *   Security in Supabase, not this file. Never put a secret key in any file.
 * DATES: Dates are approximate: P1 planning ~Nov 16-17 2026, P2 first app ~Nov 17, P3 fixes from QA testing ~Nov 17-19, P4 page split, popups, receipt page ~Nov 19-20. See README 'How dates are given'.
 * MORE: README.md (overview and rebuild), CODE_MAP.md (where each thing lives).
 */
/*
 * TOP BAR injected here so all pages share one copy. Order: app name, nav links, Tasks badge,
 * profile button (right side, a classic layout: you asked for this [P3-P4]). It is hidden
 * until sign-in succeeds (start() shows it). SOURCE: MDN insertAdjacentHTML.
 */
document.body.insertAdjacentHTML("afterbegin",'<header><button class="hb noprint" id="hb" hidden aria-label="Menu" aria-expanded="false" aria-controls="nav"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button><a class="brand" href="index.html" style="color:inherit;text-decoration:none;font-weight:700;font-size:17px">Order Tracker</a><nav id="nav"></nav><a id="badge" href="tasks.html" class="noprint" style="color:inherit;text-decoration:none">Tasks<span class="badge" id="n">0</span></a><div class="pwrap noprint" id="pwrap" style="display:none"><button class="pfb" id="pfb" aria-label="Profile menu" aria-haspopup="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg></button><div class="pmenu" id="pmenu"></div></div></header>');
/*
 * $ = short for document.querySelector. H = escapes text before it goes into HTML so
 * a name like <b>x</b> cannot inject markup (XSS). [P2]
 * SOURCE: OWASP XSS Prevention Cheat Sheet (escape &, <, >, quote characters).
 */
const $=s=>document.querySelector(s),H=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
/*
 * THE SUPABASE CLIENT. CONFIG comes from config.js (project URL + publishable key).
 * The publishable key is meant to be public ONLY because Row Level Security is on. [P2]
 * SOURCE: your Supabase > API Keys screen (Nov 17): "Publishable keys can be safely shared publicly".
 * supabase-js docs: https://supabase.com/docs/reference/javascript/initializing
 */
const sb=supabase.createClient(CONFIG.SUPABASE_URL,CONFIG.SUPABASE_KEY);
/*
 * S = shared state. sites/skus/sup are the dropdown lists loaded by loadData().
 * S.me = the signed-in user ({id,name}). S.lines = order lines being typed on log.html.
 * S.task = a pending task being turned into an order. role = admin, purchaser or site_staff.
 */
const S={sites:[],skus:[],sup:[],groups:[],task:null,lines:[]};let role="none";
/*
 * today() gives YYYY-MM-DD, the format <input type=date> uses, so dates compare correctly as text.
 * [P7, Dec 14 2026] "Today" is the date in the BUSINESS TIMEZONE (BIZ_TZ), which an admin sets on the dashboard
 * (database setting app_settings.business_timezone, read by loadData()). It used to be the UTC date, which is already
 * "tomorrow" after 6 PM Central (QA test A4). BIZ_TZ is Central until the setting has loaded or if it cannot be read.
 * dayIn(tz,d) = the calendar date of instant d in timezone tz. addDays() moves a YYYY-MM-DD date and never drifts with daylight saving.
 * dayDiff(a,b) = whole days from date a to date b. startOfDay()/endOfDay() give the UTC instants a business day begins and ends,
 * for filtering timestamp columns (usage events) by business day.
 * money() formats US dollars (you said all amounts are USD, Nov 17). SOURCE: MDN toLocaleString and Intl.DateTimeFormat.
 */
let BIZ_TZ="America/Chicago";
const dayIn=(tz,d)=>{const x=d||new Date();try{return x.toLocaleDateString("en-CA",{timeZone:tz})}catch(e){return x.toISOString().slice(0,10)}};
const addDays=(day,n)=>new Date(Date.parse(day+"T00:00:00Z")+n*864e5).toISOString().slice(0,10);
const dayDiff=(a,b)=>Math.round((Date.parse(b+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/864e5);
const localToUtc=(day,time,tz)=>{
  const g=new Date(day+"T"+time+"Z");
  try{const p=Object.fromEntries(new Intl.DateTimeFormat("en-US",{timeZone:tz,hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"}).formatToParts(g).map(x=>[x.type,x.value]));
    const asUtc=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);
    return new Date(g.getTime()-(asUtc-g.getTime())).toISOString()}catch(e){return g.toISOString()}
};
const startOfDay=day=>localToUtc(day,"00:00:00",BIZ_TZ),endOfDay=day=>localToUtc(day,"23:59:59",BIZ_TZ);
const today=()=>dayIn(BIZ_TZ),money=n=>"$"+(+n||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
/* [P7, Dec 14 2026] Business timezone picker (admin only, on the People page; shared here so any page can show the name). The choices are the US timezones; the database accepts any real name
 * (set_business_timezone, migration 011), and a name set by hand that is not in this list is shown as typed. */
const TZ_CHOICES=[["America/New_York","Eastern"],["America/Chicago","Central"],["America/Denver","Mountain"],["America/Phoenix","Arizona"],["America/Los_Angeles","Pacific"],["America/Anchorage","Alaska"],["Pacific/Honolulu","Hawaii"]];
const tzName=tz=>(TZ_CHOICES.find(c=>c[0]===tz)||[0,tz])[1];
const tzOptions=sel=>(TZ_CHOICES.some(c=>c[0]===sel)?TZ_CHOICES:TZ_CHOICES.concat([[sel,sel]])).map(c=>`<option value="${H(c[0])}"${c[0]===sel?" selected":""}>${H(c[1])}</option>`).join("");
async function bizTzSave(after){
  const tz=$("#tz").value,label=$("#tz").selectedOptions[0].text;
  if(tz===BIZ_TZ)return;
  if(!await ask("Change the business timezone to "+label+"?","This changes what \"today\" is for everyone, and the automatic send hour is then read in "+label+" time.",{ok:"Change timezone",safe:true})){$("#tz").value=BIZ_TZ;return}
  const r=await sb.rpc("set_business_timezone",{p_tz:tz});
  if(r.error){msg(nice(r.error,"save the timezone"),1);$("#tz").value=BIZ_TZ;return}
  BIZ_TZ=tz;msg("Business timezone set to "+label+".");if(after)after();
}
/*
 * opt() builds <option> tags from a list. The third argument can be a column name or a function
 * (used where the label combines two columns, like SKU code + description).
 */
const opt=(a,v,l)=>a.map(x=>`<option value="${x[v]}">${H(typeof l==="function"?l(x):x[l])}</option>`).join("");
/*
 * Looks up a SKU code from its internal id. Used wherever a table shows a SKU instead of a number.
 */
const skuName=id=>{const k=S.skus.find(x=>x.sku_id==id);return k?k.sku_code:id};
/*
 * Page intro line shown under the menu. You asked every page to explain what it is for (Part 14 test). [P3]
 */
const I=t=>`<p class="m" style="margin:0 0 12px">${t}</p>`;
/*
 * CHART TOOLTIP [P3]: you reported hovering a chart point showed no number. The old browser
 * <title> tooltip is slow and the points were tiny, so points now carry data-t text and this floating
 * box follows the pointer (also works by tapping on a phone). SOURCE: MDN mouseover/mousemove events.
 */
const tip=document.createElement("div");tip.id="tip";document.body.appendChild(tip);
const tt=e=>{const el=e.target.closest&&e.target.closest("[data-t]");if(!el){tip.style.display="none";return}tip.textContent=el.dataset.t;tip.style.display="block";tip.style.left=Math.max(4,Math.min(e.clientX+12,innerWidth-tip.offsetWidth-8))+"px";tip.style.top=Math.max(4,e.clientY-36)+"px"};
["mouseover","mousemove","click"].forEach(v=>document.addEventListener(v,tt));
/*
 * D = run a delete or update and CONFIRM something changed. WHY [P3]: with Row Level Security,
 * Supabase reports success even when a policy hides the row and 0 rows change. .select() returns the
 * affected rows, so an empty result means "blocked". Third argument z = message for that case.
 * SOURCE: Supabase docs, "Row Level Security" (silent zero-row updates) and delete()/select().
 */
async function D(q,c,z){const{data,error}=await q.select();if(error){msg(nice(error,c),1);return false}if(!data||!data.length){msg(z||"Nothing was deleted. You may not have permission to delete this.",1);return false}return true}
/*
 * cnt = count rows that point at something, without downloading them (head:true).
 * SOURCE: supabase-js docs, select() count option.
 */
const cnt=async(t,c,v)=>{const{count}=await sb.from(t).select("*",{count:"exact",head:true}).eq(c,v);return count||0};
/*
 * USE = what to check BEFORE deleting a supplier, SKU or site. [P4] Added because test 16.4 was unclear:
 * the app now explains "still used by 6 orders" itself instead of relying on database errors.
 * Orders and tasks are not listed: orders delete together with their lines and deliveries.
 */
const USE={supplier_id:async id=>[["orders",await cnt("orders","supplier_id",id)]],sku_id:async id=>[["order lines",await cnt("order_lines","sku_id",id)],["usage records",await cnt("usage_events","sku_id",id)],["deliveries",await cnt("inventory_records","sku_id",id)]],site_id:async id=>[["orders",await cnt("orders","site_id",id)],["usage records",await cnt("usage_events","site_id",id)],["pending tasks",await cnt("pending_tasks","site_id",id)]]};
/*
 * bindDel() wires every trash button (class xdel). data-k says what it is (order_id, sku_id, ...),
 * data-i the id, data-n the name for the question, data-x extra warning text. [P3, popup P4]
 * FLOW: 1) pre-check usage -> info popup if used. 2) ask() popup. 3) delete. 4) refresh().
 * ORDERS are special: deliveries first, then lines, then the order (the database links them) .
 * SOURCE for FK behaviour: PostgreSQL docs, foreign keys. Error 23503 is translated by nice().
 */
function bindDel(){document.querySelectorAll(".xdel").forEach(b=>b.onclick=async e=>{
  e.stopPropagation();const k=b.dataset.k,id=+b.dataset.i,n=b.dataset.n;
  const u=USE[k];if(u){const used=(await u(id)).filter(x=>x[1]>0);if(used.length){const list=used.map(x=>x[1]+" "+x[0]).join(", ");
    if(k!=="site_id"){await ask("Can't delete "+n,"It is still used by "+list+". Remove or change those first.",{info:true});return}
    if(!await ask("Delete "+n+" and everything recorded at it?","It is still used by "+list+". Deleting it will PERMANENTLY delete all of that, including the lines and deliveries of those orders. This cannot be undone.",{ok:"Delete site and its data"}))return;
    if(await cascadeSite(id)){msg(n+" and its data were deleted.");await refresh()}return}}
  if(!await ask("Are you sure you want to delete "+n+"?",b.dataset.x||"This cannot be undone."))return;
  const FK={fk:"It can't be deleted because it is used by orders, deliveries or usage. Remove those first."};let ok=false;
  if(k==="order_id"){
    const a=await sb.from("inventory_records").delete().eq("order_id",id);if(a.error){msg(nice(a.error,FK),1);return}
    const c=await sb.from("order_lines").delete().eq("order_id",id);if(c.error){msg(nice(c.error,FK),1);return}
    ok=await D(sb.from("orders").delete().eq("order_id",id),FK)
  }else{const tb={supplier_id:"suppliers",sku_id:"skus",site_id:"sites",task_id:"pending_tasks",inventory_id:"inventory_records",usage_id:"usage_events"}[k];ok=await D(sb.from(tb).delete().eq(k,id),FK)}
  if(ok){msg(n+" deleted.");await refresh()}
})}
/*
 * IDLE SIGN-OUT [P5, Nov 25 2026]: part of the security work you asked for. If nothing is touched for CONFIG.IDLE_MINUTES (default 60),
 * the person is signed out and sent to the sign-in page with a note. Activity = mouse, keys, touch, scroll, click. Checked every 30 seconds.
 * It only runs once someone is signed in (S.me is set by start()). LIMIT: this is a browser timer, so it protects an unattended screen,
 * not a stolen password; Row Level Security and (planned) two-step verification do that. idleExpired(now) is separate so it can be tested.
 */
let lastActive=Date.now();
["mousemove","keydown","click","touchstart","scroll"].forEach(ev=>addEventListener(ev,()=>{lastActive=Date.now()},{passive:true}));
function idleExpired(now){const m=CONFIG.IDLE_MINUTES===undefined?60:CONFIG.IDLE_MINUTES;return m>0&&(now||Date.now())-lastActive>m*60000}
setInterval(async()=>{if(!S.me||!S.me.id)return;if(idleExpired()){await sb.auth.signOut();location.href="index.html?idle=1"}},30000);
/*
 * PEOPLE HELPERS [P5, Nov 25 2026] used by people.html and account.html.
 * ago(ts): "today", "yesterday", "12 days ago", "5 months ago", or "never" - friendlier than a raw timestamp and it makes a
 * person who has never signed in stand out. tenure(date): "2 years, 3 months" since the employment date. ini(name): initials for
 * the round avatar (no photos are stored, so nothing personal beyond the name is shown). All three are plain date maths, no library.
 */
function ago(ts){if(!ts)return"never";const d=Math.floor((Date.now()-new Date(ts))/864e5);if(d<=0)return"today";if(d===1)return"yesterday";if(d<45)return d+" days ago";if(d<700)return Math.round(d/30)+" months ago";return Math.round(d/365)+" years ago"}
function tenure(dt){if(!dt)return"";const a=new Date(dt),n=new Date();let m=(n.getFullYear()-a.getFullYear())*12+n.getMonth()-a.getMonth();if(n.getDate()<a.getDate())m--;if(m<1)return"just started";const y=Math.floor(m/12),r=m%12;return(y?y+" year"+(y===1?"":"s"):"")+(y&&r?", ":"")+(r?r+" month"+(r===1?"":"s"):"")}
function ini(n){const p=String(n||"?").trim().split(/\s+/);return((p[0]||"?")[0]+(p.length>1?p[p.length-1][0]:"")).toUpperCase()}
/*
 * logUse(event, extra): quietly record an AI-related event in the ai_usage_log table. [P5, ~Nov 21 2026]
 * WHY: you asked to track the prompts used in the app. Today the receipt scanner runs on claude.ai by copy and paste, so the
 * app can only COUNT events (prompt copied, receipt saved). It cannot see tokens or cost: those happen inside your claude.ai
 * plan. If scanning later goes through the Claude API, the API reply includes input and output token counts; the same table has
 * columns ready for them (source = 'api', input_tokens, output_tokens, cost_usd) and the dashboard card fills in automatically.
 * It NEVER shows an error and never blocks the user: if the table does not exist yet, the insert simply fails unseen.
 * The database sets created_by (the signed-in user) and created_at itself.
 */
async function logUse(event,extra){try{await sb.from("ai_usage_log").insert(Object.assign({event:event,source:"copy_paste"},extra||{}))}catch(e){}}
/*
 * cascadeSite(id): delete a site TOGETHER with everything recorded at it. [P4, ~Nov 20 2026]
 * WHY: you deleted the site's deliveries and usage from its QR page but the site would not go away, because
 * ORDERS still named it as their destination (the database links them, error 23503). For test clean-up that is
 * frustrating, so for SITES ONLY the popup now offers "Delete site and its data" with the counts spelled out.
 * Suppliers and SKUs keep the safer "can't delete, it is in use" rule (deleting them would silently rewrite history).
 * ORDER OF DELETES matters because of foreign keys: deliveries -> (clear task links) -> order lines -> orders ->
 * usage -> tasks -> site assignments -> the site itself. The browser cannot run a database transaction, so a failure
 * part-way leaves earlier steps done; the red bar says which step failed and you can simply try again.
 * site_assignments may not exist yet (it is created with the security prompt), so errors there are ignored.
 */
async function cascadeSite(id){
  const er=async(p,skip)=>{const{error}=await p;if(error&&!skip){msg(nice(error),1);return false}return true};
  const{data:os,error:e0}=await sb.from("orders").select("order_id").eq("site_id",id);
  if(e0){msg(nice(e0),1);return false}
  const ids=(os||[]).map(o=>o.order_id);
  if(ids.length){
    if(!await er(sb.from("inventory_records").delete().in("order_id",ids)))return false;
    if(!await er(sb.from("pending_tasks").update({completed_order_id:null}).in("completed_order_id",ids)))return false;
    if(!await er(sb.from("order_lines").delete().in("order_id",ids)))return false;
    if(!await er(sb.from("orders").delete().in("order_id",ids)))return false;
  }
  if(!await er(sb.from("usage_events").delete().eq("site_id",id)))return false;
  if(!await er(sb.from("pending_tasks").delete().eq("site_id",id)))return false;
  await er(sb.from("site_assignments").delete().eq("site_id",id),true);
  return D(sb.from("sites").delete().eq("site_id",id),{fk:"Something else still points at this site, so it could not be deleted."});
}
/*
 * PROFILE MENU open/close, and the global ENTER KEY rule below. [P3]
 * You asked: "anytime there is a button I want to press Enter". Rule: Enter inside a text/number/date box
 * clicks the nearest [data-enter] target, else the first enabled primary button in the same card or bar.
 * Excludes buttons, radios, checkboxes. Delete/edit icon buttons are never auto-clicked.
 */
/* HAMBURGER [P4, ~Nov 21 2026]: on phones (CSS shows the button under 800px wide) the nav links collapse into a
 * dropdown. WHY: you sent a phone screenshot where seven links wrapped into a tall block and pushed the profile icon
 * down; you asked for all options in a hamburger on every page. One change here covers every page because the bar is shared.
 * The nav and the profile menu close each other so only one is open. aria-expanded keeps screen readers informed (MDN ARIA). */
const closeNav=()=>{$("#nav").classList.remove("open");$("#hb").setAttribute("aria-expanded","false")};
$("#hb").onclick=e=>{e.stopPropagation();$("#pmenu").classList.remove("open");const o=$("#nav").classList.toggle("open");$("#hb").setAttribute("aria-expanded",o?"true":"false")};
/*
 * fitNav(): show the hamburger ONLY when the menu links genuinely do not fit on one line. [Nov 25 2026]
 * History: the first version switched at a fixed width (800px). On your computer the window was narrower than that in CSS pixels
 * (a Mac's browser zoom and window size count), so the hamburger showed even though all the links fit. A fixed number cannot know
 * your screen, zoom or how many links you have (admins also get People), so this MEASURES instead: it lays the links out normally,
 * and if any link wrapped onto a second line, or the bar grew tall, it adds class "compact" to the header (CSS then collapses the links
 * into the hamburger dropdown). Otherwise the hamburger stays hidden. It re-checks when the window is resized, when fonts finish loading,
 * and after sign-in builds the menu. SOURCE: MDN getBoundingClientRect and the resize event.
 */
function fitNav(){
  const h=document.querySelector("header"),nav=$("#nav"),hb=$("#hb");
  h.classList.remove("compact");closeNav();
  const links=Array.prototype.slice.call(nav.children);
  if(!links.length){hb.hidden=true;return}
  const t0=links[0].getBoundingClientRect().top;
  const wrapped=links.some(l=>l.getBoundingClientRect().top>t0+4)||h.offsetHeight>72;
  h.classList.toggle("compact",wrapped);hb.hidden=!wrapped;
}
let fitT;addEventListener("resize",()=>{clearTimeout(fitT);fitT=setTimeout(fitNav,120)});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if($("#nav").children.length)fitNav()});
$("#pfb").onclick=e=>{e.stopPropagation();closeNav();$("#pmenu").classList.toggle("open")};
document.addEventListener("click",()=>{$("#pmenu").classList.remove("open");closeNav()});
/*
 * Capture of Escape (closes the menu) and Enter (see rule above). Selects are skipped on purpose: Enter
 * has its own meaning there. Table rows being edited set data-enter so Enter saves the row.
 */
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"){$("#pmenu").classList.remove("open");closeNav()}
  if(e.key!=="Enter"||e.isComposing)return;
  const t=e.target;if(!t||t.tagName!=="INPUT"||["button","checkbox","radio","submit"].includes(t.type))return;
  const sc=t.closest("[data-enter],.card,.bar");if(!sc)return;
  const b=sc.dataset.enter?document.querySelector(sc.dataset.enter):(sc.querySelector("button.pri:not(:disabled)")||sc.querySelector("button:not(:disabled):not(.del):not(.xdel):not(.ed):not(.ed2)"));
  if(b&&!b.disabled){e.preventDefault();b.click()}
});
/*
 * msg() shows the green (ok) or red (bad) bar at the top for 5 seconds. [P3]
 * You asked for a green bar "Supplier added"; it moved to the top because the bottom was easy to miss.
 */
function msg(t,bad){const m=$("#msg");m.textContent=t;m.className=bad?"bad":"ok";setTimeout(()=>m.textContent="",5000)}
/*
 * nice() turns database errors into plain English. [P3]
 * Codes are PostgreSQL SQLSTATE: 23505 duplicate, 23514 check rule, 23503 linked record, 23502 required.
 * c = optional custom wording per call, e.g. {dup:"TEST-1 was already added."}.
 * A custom message raised by a database trigger (no "violates check constraint" text) is shown as-is,
 * because that is how the arrival-date rule explains itself. [P3, test 5.4]
 * SOURCE: https://www.postgresql.org/docs/current/errcodes-appendix.html
 */
function nice(e,c){c=c||{};const m=e.message||"";
  if(e.code==="23505")return c.dup||"That already exists.";
  if(e.code==="23514"){if(!/violates check constraint/.test(m))return m;const r=/constraint "([^"]+)"/.exec(m);return c.chk||("That value is not allowed"+(r?" (rule: "+r[1]+")":"")+". Please check what you typed.")}
  if(e.code==="23503")return c.fk||"That is linked to something that does not exist, or is still in use.";
  if(e.code==="23502")return "A required box was left empty.";
  if(/row-level security|permission denied/i.test(m))return "You do not have permission to do that.";
  return m}
/*
 * Q = run a read or a write that returns rows. Returns the data, or null after showing a red bar.
 * TRAP found in testing [P3]: an insert WITHOUT .select() returns data=null on success, which Q reads as
 * failure. Use W for plain inserts, or add .select() before Q.
 */
async function Q(p,c){const{data,error}=await p;if(error){msg(nice(error,c),1);return null}return data}
/*
 * W = write where success means "no error". Returns true/false. Created [P3] after the green
 * "Supplier added" bar never appeared (Q treated the empty success result as an error).
 */
async function W(p,c){const{error}=await p;if(error){msg(nice(error,c),1);return false}return true}

/* ---------- Shared constants ---------- */
/*
 * Unit-of-measure choices for new SKUs: you asked for options like gallons, pounds, inches. [P3]
 * To add a unit, add it here AND in setup.html (it has its own copy of the <select>).
 */
const UNITS=["each","pack","box","case","bag","bottle","roll","pounds","ounces","gallons","liters","inches","feet"];
/*
 * Pencil and trash icons (inline SVG, no image files or icon libraries needed).
 * Drawn as simple strokes; SOURCE: hand-written SVG paths, no library.
 */
const EDIT='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4"/></svg>';
const TRASH='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>';
/*
 * URL printed in a QR code: https://<you>.github.io/<repo>/site.html?s=<site_code>.
 * CHANGED [P4] from #site-<code> when pages were split. Labels printed before Nov 20 point at the old
 * address and will not work. Query strings work on GitHub Pages. SOURCE: MDN URLSearchParams.
 */
function sitePath(c){return location.origin+location.pathname.replace(/[^\/]*$/,"")+"site.html?s="+encodeURIComponent(c)}

/* ---------- On-screen confirmation window ---------- */
/*
 * ON-SCREEN CONFIRMATION [P4]: replaces the browser confirm() box (you asked for an on-screen popup).
 * ask(title, body, {info:true}) = single OK button; otherwise Cancel + red Delete. Returns a Promise<boolean>.
 * Cancel is focused first so pressing Enter by accident does not delete. Escape and clicking outside cancel.
 */
function ask(title,body,o){o=o||{};return new Promise(res=>{
  const d=document.createElement("div");d.className="ov";
  d.innerHTML=`<div class="mod" role="dialog" aria-modal="true"><h3>${H(title)}</h3>${body?`<p>${H(body)}</p>`:""}<div class="mb">${o.info?"":'<button id="mn">Cancel</button>'}<button id="my" class="${o.info||o.safe?"pri":"dng"}">${H(o.ok||(o.info?"OK":"Delete"))}</button></div></div>`;
  document.body.appendChild(d);
  const kd=e=>{if(e.key==="Escape"){e.stopPropagation();done(false)}};
  const done=v=>{d.remove();document.removeEventListener("keydown",kd,true);res(v)};
  document.addEventListener("keydown",kd,true);
  d.querySelector("#my").onclick=()=>done(true);const n=d.querySelector("#mn");if(n)n.onclick=()=>done(false);
  d.onclick=e=>{if(e.target===d)done(false)};(n||d.querySelector("#my")).focus();
})}

/*
 * askChoice(title, body, choices, o) [P7, Dec 14 2026]: like ask() but with a dropdown. choices = [[value, label], ...]. Returns the chosen
 * value (a string) or null on Cancel, Escape or a click outside. The OK button stays off until something is chosen. o.ok = button text,
 * o.ph = the first, empty option ("Choose a reason"). Used by the order history close-reason popup.
 */
function askChoice(title,body,choices,o){o=o||{};return new Promise(res=>{
  const d=document.createElement("div");d.className="ov";
  d.innerHTML=`<div class="mod" role="dialog" aria-modal="true"><h3>${H(title)}</h3>${body?`<p>${H(body)}</p>`:""}<p><select id="mc" style="width:100%;box-sizing:border-box"><option value="">${H(o.ph||"Choose…")}</option>${choices.map(c=>`<option value="${H(c[0])}">${H(c[1])}</option>`).join("")}</select></p><div class="mb"><button id="mn">Cancel</button><button id="my" class="pri" disabled>${H(o.ok||"OK")}</button></div></div>`;
  document.body.appendChild(d);
  const sel=d.querySelector("#mc"),ok=d.querySelector("#my");
  const kd=e=>{if(e.key==="Escape"){e.stopPropagation();done(null)}};
  const done=v=>{d.remove();document.removeEventListener("keydown",kd,true);res(v)};
  document.addEventListener("keydown",kd,true);
  sel.onchange=()=>{ok.disabled=!sel.value};
  ok.onclick=()=>{if(sel.value)done(sel.value)};d.querySelector("#mn").onclick=()=>done(null);
  d.onclick=e=>{if(e.target===d)done(null)};sel.focus();
})}

/*
 * askText(title, body, o) [P6, Dec 11 2026]: like ask() but with one typed field. Returns the typed string (it can be "" if OK is pressed
 * on an empty box) or null on Cancel, Escape or a click outside. Enter in the box = OK. o.ok = button text, o.ph = placeholder, o.auto =
 * autocomplete value (default "new-password": the field is used for a password someone ELSE will sign in with, so the browser must not
 * offer to save it as the admin's own). The text is returned exactly as typed (no trimming): callers decide what to refuse.
 * ask() is separate on purpose: it is used by every page and stays untouched.
 */
function askText(title,body,o){o=o||{};return new Promise(res=>{
  const d=document.createElement("div");d.className="ov";
  d.innerHTML=`<div class="mod" role="dialog" aria-modal="true"><h3>${H(title)}</h3>${body?`<p>${H(body)}</p>`:""}<p><input id="mt" type="text" autocomplete="${H(o.auto||"new-password")}" autocapitalize="none" spellcheck="false" placeholder="${H(o.ph||"")}" value="${H(o.value||"")}" style="width:100%;box-sizing:border-box"></p><div class="mb"><button id="mn">Cancel</button><button id="my" class="pri">${H(o.ok||"OK")}</button></div></div>`;
  document.body.appendChild(d);
  const t=d.querySelector("#mt");
  const kd=e=>{if(e.key==="Escape"){e.stopPropagation();done(null)}};
  const done=v=>{d.remove();document.removeEventListener("keydown",kd,true);res(v)};
  document.addEventListener("keydown",kd,true);
  t.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();done(t.value)}};
  d.querySelector("#my").onclick=()=>done(t.value);d.querySelector("#mn").onclick=()=>done(null);
  d.onclick=e=>{if(e.target===d)done(null)};t.focus();
})}

/* ---------- Product groups [Dec 21 2026] ----------
 * WHAT: the helpers that stop a duplicate group name. The DATABASE is the real guard (migration 026: a unique key and a
 *   Jaro-Winkler trigger at 0.95). These copies run in the page so the person gets a helpful message or a "Did you mean" first.
 * WHY SAME RULE TWICE: the page cannot be trusted alone (anyone can call the database), and the database cannot offer a suggestion.
 * groupKey(n) = the SQL rule in migration 026: letters and digits only, lower case, a trailing "s" dropped when longer than 3
 *   characters, so "Pet Foods" and "Dish ware" match "Pet Food" and "Dishware".
 * jaroWinkler(a,b) = the same score as private.jaro_winkler in SQL, 0 to 1. Plain code, no library (you asked for none).
 * similarTo(name, exceptId) = the closest existing group, with its score, or null if nothing is 0.85 or more similar.
 * SOURCE: Jaro, M. (1989) and Winkler, W. (1990) string comparison; PostgreSQL docs for regular expressions ([[:alnum:]]).
 */
const groupKey=n=>{const k=String(n||"").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");return k.length>3&&k.endsWith("s")?k.slice(0,-1):k};
function jaroWinkler(a,b){
  const s1=String(a),s2=String(b),l1=s1.length,l2=s2.length;
  if(!l1&&!l2)return 1;if(!l1||!l2)return 0;
  const w=Math.max(Math.max(l1,l2)/2-1,0)|0,m1=new Array(l1).fill(false),m2=new Array(l2).fill(false);
  let matches=0,trans=0,k=0;
  for(let i=0;i<l1;i++){for(let j=Math.max(0,i-w);j<=Math.min(l2-1,i+w);j++){if(!m2[j]&&s1[i]===s2[j]){m1[i]=m2[j]=true;matches++;break}}}
  if(!matches)return 0;
  for(let i=0;i<l1;i++){if(m1[i]){while(!m2[k])k++;if(s1[i]!==s2[k])trans++;k++}}
  const jaro=(matches/l1+matches/l2+(matches-trans/2)/matches)/3;
  let p=0;while(p<4&&p<Math.min(l1,l2)&&s1[p]===s2[p])p++;
  return jaro>0.7?jaro+p*0.1*(1-jaro):jaro;
}
function similarTo(name,exceptId){
  const k=groupKey(name);
  const best=S.groups.filter(g=>g.product_group_id!=exceptId).map(g=>({g,s:groupKey(g.name)===k?1:jaroWinkler(k,groupKey(g.name))})).sort((a,b)=>b.s-a.s)[0];
  return best&&best.s>=0.85?best:null;
}

/* ---------- Sign in, data loading, page start ---------- */
/*
 * Loads the three dropdown lists every page needs. Called by start() and refresh().
 */
async function loadData(){
  const r=await Promise.all([Q(sb.from("sites").select("*").order("name")),Q(sb.from("skus").select("*").order("sku_code")),Q(sb.from("suppliers").select("*").order("name")),Q(sb.from("product_group").select("*").order("name")),bizTz()]);
  S.sites=r[0]||[];S.skus=r[1]||[];S.sup=r[2]||[];S.groups=r[3]||[];
  if(r[4])BIZ_TZ=r[4];
}
// The business timezone from the database (migration 011). Silent on any error: the pages keep Central.
async function bizTz(){
  try{const r=await sb.rpc("get_business_timezone");return r.error||typeof r.data!=="string"||!r.data?null:r.data}catch(e){return null}
}
/* ---------- Guided tour ("How to use") ---------- */
/*
 * tour(steps) [Dec 27 2026]: walks the user through real things on the page, one box at a time, with an arrow to each.
 * WHY here: any page can use it by passing its own steps; Order history, Log order and Scan receipt do.
 * done (optional) runs when the tour ends.
 * A step = {el:"css selector" (may list several, they get one outline), title, text, before:function (optional, e.g. open a row),
 * roles:["admin"] (optional)}. A step whose element is not on screen is skipped (empty list, all orders closed).
 * The clear layer under the box blocks clicks, so the tour can never change data. Close or Escape ends it.
 * SOURCE: MDN getBoundingClientRect and scrollIntoView. Styles: .tour-* in style.css.
 */
function tour(steps,done){
  if($(".tour"))return;
  const list=steps.filter(s=>!s.roles||s.roles.includes(role));
  const from=document.activeElement;
  /* A comma list outlines everything it matches; a single selector outlines only the first match. */
  const found=s=>(s.el.includes(",")?[...document.querySelectorAll(s.el)]:[$(s.el)].filter(Boolean)).map(e=>e.closest("label")||e);   /* a form field is outlined with its label */
  let undo=null;   /* puts back what the current step's before() changed */
  const restore=()=>{if(undo)undo();undo=null};
  const d=document.createElement("div");d.className="tour noprint";
  d.innerHTML='<div class="tour-hole"></div><div class="tour-box" role="dialog" aria-modal="true" aria-labelledby="tour-h"><i class="tour-arrow"></i><p class="tour-n"></p><h3 id="tour-h"></h3><p class="tour-t" aria-live="polite"></p><div class="tour-b"><button class="tour-x">Close</button><span></span><button class="tour-p">Back</button><button class="tour-next pri">Next</button></div></div>';
  const q=c=>d.querySelector(c),hole=q(".tour-hole"),box=q(".tour-box"),arrow=q(".tour-arrow");
  let i=0,els=[],shown=[];
  const place=()=>{
    if(!els.length)return;
    const r=els.map(e=>e.getBoundingClientRect()),vw=document.documentElement.clientWidth,vh=window.innerHeight;
    const L=Math.max(4,Math.min(...r.map(x=>x.left))-6),R=Math.min(vw-4,Math.max(...r.map(x=>x.right))+6),T=Math.min(...r.map(x=>x.top))-6,B=Math.max(...r.map(x=>x.bottom))+6;
    Object.assign(hole.style,{left:L+"px",top:T+"px",width:Math.max(0,R-L)+"px",height:Math.max(0,B-T)+"px"});
    const bw=box.offsetWidth,bh=box.offsetHeight,below=B+14+bh<=vh||T-14-bh<0;
    const x=Math.max(12,Math.min((L+R)/2-bw/2,vw-bw-12)),y=Math.max(8,Math.min(below?B+14:T-14-bh,vh-bh-8));   /* never off screen, so Next can always be pressed */
    Object.assign(box.style,{left:x+"px",top:y+"px"});
    box.classList.toggle("up",!below);
    arrow.style.left=Math.max(14,Math.min((L+R)/2-x-8,bw-30))+"px";
  };
  const end=()=>{d.remove();restore();if(done)done();removeEventListener("resize",place);removeEventListener("scroll",place,true);document.removeEventListener("keydown",key,true);if(from&&from.focus)from.focus()};
  const show=()=>{
    const s=shown[i];restore();if(s.before)undo=s.before()||null;els=found(s);
    q(".tour-n").textContent="Step "+(i+1)+" of "+shown.length;
    q("h3").textContent=s.title;q(".tour-t").textContent=s.text;
    q(".tour-p").disabled=i===0;q(".tour-next").textContent=i===shown.length-1?"Done":"Next";
    els[0].scrollIntoView({block:"center",inline:"center"});
    /* If the note fits neither under nor over the outline, slide the page so the outline sits just below the top bar. */
    const rs=els.map(e=>e.getBoundingClientRect()),top=Math.min(...rs.map(x=>x.top)),bottom=Math.max(...rs.map(x=>x.bottom));
    if(bottom+22+box.offsetHeight>window.innerHeight&&top-22-box.offsetHeight<0){const h=$("header");window.scrollBy(0,top-(h?h.offsetHeight:0)-10)}
    place();q(".tour-next").focus();
  };
  const key=e=>{
    if(e.key==="Escape"){e.stopPropagation();end()}
    /* Tab stays inside the box. */
    if(e.key==="Tab"){const b=[...box.querySelectorAll("button:not(:disabled)")],n=b.indexOf(document.activeElement);e.preventDefault();b[(n+(e.shiftKey?-1:1)+b.length)%b.length].focus()}
  };
  shown=list.filter(s=>found(s).length);
  if(!shown.length)return msg("There is nothing on this page to show yet.",1);
  document.body.appendChild(d);
  d.onclick=e=>e.stopPropagation();
  q(".tour-x").onclick=end;q(".tour-p").onclick=()=>{i--;show()};q(".tour-next").onclick=()=>{if(i===shown.length-1)return end();i++;show()};
  addEventListener("resize",place);addEventListener("scroll",place,true);document.addEventListener("keydown",key,true);
  show();
}
/*
 * PAGE = the current page function, so refresh() can redraw it after a save or delete.
 */
let PAGE=null;
/*
 * refresh() = reload dropdown data and redraw the page. Replaces the old single-page boot() [P4].
 */
async function refresh(){await loadData();await PAGE()}
/*
 * Counts open pending tasks for the red Tasks badge. head:true = count only, no rows downloaded.
 */
async function badge(){const{count}=await sb.from("pending_tasks").select("*",{count:"exact",head:true}).eq("status","open");$("#n").textContent=count||0}
/*
 * Sign-in form [P2]. Enter key works through the global rule. After success the page reloads
 * so start() runs again with a session. SOURCE: supabase-js auth.signInWithPassword.
 */
/*
 * toEmail(u): turns what a person types into the address Supabase stores. [P5, ~Nov 21 2026]
 * "Maria" -> maria@<CONFIG.AUTH_DOMAIN>. Anything containing "@" is used as typed, so your own real-email admin
 * login keeps working. Lower-cased so "Maria" and "maria" are the same person. WHY not look the email up from the
 * username in the database: that needs a function callable by anyone, which lets strangers test which usernames exist.
 * The same function is used by people.html when creating accounts, so the two can never disagree.
 */
function toEmail(u){u=String(u||"").trim().toLowerCase();return u.indexOf("@")>=0?u:u+"@"+(CONFIG.AUTH_DOMAIN||"staff.dogstop.invalid")}
function login(){
  $("#app").innerHTML=`<div class="card" style="max-width:360px;margin:40px auto"><h2>Sign in</h2><div class="g" style="grid-template-columns:1fr"><label>Username<input id="em" type="text" autocapitalize="none" autocorrect="off" autocomplete="username"></label><label>Password<input id="pw" type="password" autocomplete="current-password"></label><button class="pri" id="in">Sign in</button></div></div>`;
  $("#in").onclick=async()=>{const u=$("#em").value.trim();if(!u||!$("#pw").value)return msg("Enter your username and password.",1);
    $("#in").disabled=true;
    const{error}=await sb.auth.signInWithPassword({email:toEmail(u),password:$("#pw").value});
    if(error){msg(/invalid login/i.test(error.message)?"Wrong username or password.":error.message,1);$("#in").disabled=false;return}
    await sb.rpc("record_login");   /* stamps last_login in the database; a failure here must never block sign-in */
    location.reload()};
  if(/[?&]idle=1/.test(location.search))msg("You were signed out because you were away for a while. Please sign in again.");
  $("#pwrap").style.display="none";$("#em").focus();
}
/*
 * Menu order. Each entry is [file name without .html, label]. To add a page: create <name>.html,
 * add it here, and (if staff may use it) to the allowed list in start().
 */
const NAV=[["index","Dashboard"],["log","Orders"],["request","Request supplies"],["history","Order history"],["tasks","Pending tasks"],["sites","Sites"],["setup","Setup"]];
/*
 * start(page, fn) runs on every page: session check -> profile -> role gate -> menu -> data -> fn().
 * site_staff users are sent to sites.html if they open any other page (the database enforces the real limits).
 * S.me.name falls back to the user id in the profile menu (your instruction, Nov 19).
 */
async function start(page,fn){
  PAGE=fn;
  const{data:{session}}=await sb.auth.getSession();
  if(!session)return login();
  /* Profile read [P5]: asks for the new account columns first. If the database has not been migrated yet (error), it falls
   * back to the two old columns so the app keeps working during the upgrade. Run the database prompts BEFORE relying on People. */
  let pr=await sb.from("profiles").select("role,display_name,first_name,last_name,username,position,employment_date,last_login,is_active").eq("user_id",session.user.id).maybeSingle();
  if(pr.error)pr=await sb.from("profiles").select("role,display_name").eq("user_id",session.user.id).maybeSingle();
  const p=pr.data;
  if(p&&p.is_active===false){await sb.auth.signOut();login();msg("This account is turned off. Ask a manager.",1);return}
  role=p?p.role:"none";
  const full=p?((p.first_name||"")+" "+(p.last_name||"")).trim():"";
  S.me={id:session.user.id,name:full||(p&&p.display_name?p.display_name.trim():""),username:(p&&p.username)||"",p:p||{}};
  const staff=role==="site_staff";
  if(staff&&!["sites","site","account","request"].includes(page))return location.replace("sites.html");
  if(page==="people"&&role!=="admin")return location.replace("index.html");
  if(page==="claude-api"&&role!=="admin")return location.replace("index.html");   /* Claude API page is admin only (the database enforces it too) */   /* People is admin only (the database enforces it too) */
  $("#nav").innerHTML=(staff?[["request","Request supplies"],["sites","Sites"]]:NAV.concat(role==="admin"?[["people","People"],["claude-api","Claude API"]]:[])).map(x=>`<a href="${x[0]}.html" class="${page===x[0]||(page==="site"&&x[0]==="sites")||(page==="scan"&&x[0]==="log")?"on":""}">${x[1]}</a>`).join("")+`<a href="${H(CONFIG.MAIN_APP_URL)}">Main app</a>`;
  $("#badge").style.display=staff?"none":"";
  $("#pmenu").innerHTML=`<div class="pn">${H(S.me.name||S.me.id)}</div><a href="account.html">Account</a><a href="#" id="out">Sign out</a>`;
  $("#pwrap").style.display="block";
  $("#out").onclick=async e=>{e.preventDefault();await sb.auth.signOut();location.href="index.html"};
  fitNav();   /* menu and profile button now exist: decide hamburger or full links */
  /* [P8, Dec 25 2026] Orders tabs: "Type it in" (log.html) and "From a receipt" (scan.html) share one menu item. */
  if(page==="log"||page==="scan")$("#app").insertAdjacentHTML("beforebegin",`<div class="tabs noprint" role="group" aria-label="Orders"><a href="log.html"${page==="log"?' class="on" aria-current="page"':""}>Type it in</a><a href="scan.html"${page==="scan"?' class="on" aria-current="page"':""}>From a receipt</a></div>`);
  await loadData();badge();fn();
}
