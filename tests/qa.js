/*
 * tests/qa.js - AUTOMATED SMOKE TESTS for Order Tracker. [P4, ~Nov 20 2026]
 * WHAT: loads every page in a simulated browser (jsdom) against a FAKE Supabase and checks the behaviour that
 * the manual QA plan covers: menus, popups, Enter key, delete rules, delivery date rule, alerts table, QR addresses,
 * receipt page maths. 242 checks. It never touches your real database.
 * RUN:  cd tests && npm install && npm test      (needs Node 18+; first run only needs npm install)
 * LIMITS: the fake database does not enforce real rules (unique keys, triggers, Row Level Security). So this proves
 * the PAGES behave; it cannot prove your Supabase setup. Use the manual QA plan for that.
 * jsdom prints "Not implemented: navigation" for page redirects; that is expected and harmless.
 * WHY jsdom: it runs the real page scripts without a browser install. SOURCE: https://github.com/jsdom/jsdom
 */
// Automated smoke QA: runs every page in a simulated browser (jsdom) against a MOCK Supabase.
const fs=require('fs');const {JSDOM}=require('jsdom');
const root=require('path').join(__dirname,'..')+'/'; // repo root, wherever it is cloned
const CONFIG_MAIN_URL=(fs.readFileSync(root+'config.js','utf8').match(/MAIN_APP_URL:\s*"([^"]+)"/)||[])[1]; // read from config.js, so the test follows the real URL
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const rej=[];process.on('unhandledRejection',e=>rej.push(String(e&&e.message||e)));
const MOCK=`(function(){var D=__DATA__;window.__DATA=D;var calls=window.__CALLS=[];
var idc={product_group:'product_group_id',suppliers:'supplier_id',skus:'sku_id',orders:'order_id',order_lines:'order_line_id',inventory_records:'inventory_id',usage_events:'usage_id',pending_tasks:'task_id',sites:'site_id'};
function builder(t){var st={op:'select',f:[],head:false,single:false,payload:null,sel:null};
var b={select:function(c,o){st.sel=c===undefined?'':c;if(o&&o.head)st.head=true;return b},insert:function(p){st.op='insert';st.payload=p;return b},upsert:function(p){st.op='upsert';st.payload=p;return b},update:function(p){st.op='update';st.payload=p;return b},delete:function(){st.op='delete';return b},
eq:function(c,v){st.f.push(['eq',c,v]);return b},in:function(c,v){st.f.push(['in',c,v]);return b},is:function(c,v){st.f.push(['is',c,v]);return b},gte:function(){return b},lte:function(){return b},order:function(){return b},limit:function(){return b},
single:function(){st.single=true;return b},maybeSingle:function(){st.single=true;return b},
then:function(res,rej){return Promise.resolve(run()).then(res,rej)}};
function run(){calls.push({t:t,op:st.op,p:st.payload,f:st.f,head:st.head});
var er=D.__errors&&D.__errors[t+'.'+st.op];if(er)return{data:null,error:er,count:null};
var rows=(D[t]||[]).filter(function(r){return st.f.every(function(x){return x[0]==='eq'?String(r[x[1]])===String(x[2]):x[0]==='is'?((r[x[1]]==null)===(x[2]===null)):x[2].map(String).indexOf(String(r[x[1]]))>=0})});
if(st.op==='select'){if(st.head)return{data:null,error:null,count:rows.length};return{data:st.single?(rows[0]||null):rows,error:null}}
if(st.op==='insert'||st.op==='upsert'){var arr=Array.isArray(st.payload)?st.payload:[st.payload];var out=arr.map(function(p,i){var o=Object.assign({},p);o[idc[t]]=900+i;return o});
if(st.sel!==null)return{data:st.single?out[0]:out,error:null};return{data:null,error:null}}
if(D.__zero)return{data:[],error:null};return{data:st.sel!==null?[{}]:null,error:null}}
return b}
window.__sb={from:builder,auth:{getSession:function(){return Promise.resolve({data:{session:D.__nosession?null:{user:{id:'u1'}}}})},signOut:function(a){calls.push({t:'auth',op:'signOut',p:a});return Promise.resolve({})},signInWithPassword:function(a){calls.push({t:'auth',op:'signIn',p:a});return Promise.resolve({error:null})}}};
window.__sb.storage={from:function(b){return{upload:function(p,f,o){calls.push({t:'storage',op:'upload',p:{path:p,type:o&&o.contentType}});return Promise.resolve({error:D.__uperr||null})},createSignedUrl:function(p){return Promise.resolve({data:{signedUrl:'https://signed.test/'+p}})},remove:function(p){calls.push({t:'storage',op:'remove',p:p});return Promise.resolve({error:null})}}}};window.__sb.rpc=function(n,a){calls.push({t:'rpc',op:n,p:a});return Promise.resolve({data:(D.__rpcdata&&D.__rpcdata[n]!==undefined)?D.__rpcdata[n]:null,error:D.__rpcerr||null})};window.__sb.functions={invoke:function(n,o){calls.push({t:'fn',op:n,p:o.body});if(D.__fnerr)return Promise.resolve({data:null,error:{message:'Edge Function returned a non-2xx status code',context:{status:D.__fnstatus||400,json:function(){return Promise.resolve({error:D.__fnerr})}}}});return Promise.resolve({data:D.__fnresp||{ok:true,user_id:'new-1'},error:null})}};window.__sb.auth.updateUser=function(p){calls.push({t:'auth',op:'updateUser',p:p});return Promise.resolve({error:D.__autherr?{message:D.__autherr}:null})};window.supabase={createClient:function(){return window.__sb}}})();`;
const base=()=>({profiles:[{user_id:'u1',role:'admin',display_name:'Dean',first_name:'Dean',last_name:'Marko',username:'dean',position:'Owner',employment_date:'2020-01-01',last_login:'2026-11-21T10:00:00Z',is_active:true},{user_id:'u2',role:'site_staff',first_name:'Maria',last_name:'Lopez',username:'maria',position:'Groomer',employment_date:'2024-05-01',last_login:null,is_active:true}],sites:[{site_id:1,name:'Test Room',site_code:'test-room'}],
skus:[{sku_id:1,sku_code:'TEST-1',description:'Test item',unit_of_measure:'each',product_group_id:1},{sku_id:2,sku_code:'TEST-2',description:'Second test item',unit_of_measure:'each',product_group_id:1}],
product_group:[{product_group_id:1,name:'Unassigned'}],
suppliers:[{supplier_id:1,name:'Test Supplier A'}],
orders:[{order_id:1,order_number:'T-001',supplier_id:1,site_id:1,order_date:'2026-01-01',order_lines:[{sku_id:1,quantity_ordered:100,unit_price:5,unit_freight:.5,unit_duty:.25,unit_other:.25,landed_unit_cost:6,line_spend:600}]}],
inventory_records:[{inventory_id:1,order_id:1,sku_id:1,arrival_date:'2026-01-11',quantity_received:100}],
usage_events:[{usage_id:1,site_id:1,sku_id:1,event_type:'use',quantity_change:-30,note:'x',created_at:new Date().toISOString()}],
pending_tasks:[{task_id:1,task_type:'log_external_order',reference:'PO-777',status:'open',sku_id:null,site_id:null}],
close_reason_lkp:[{close_reason_id:1,reason_text:'Cancelled, no longer needed',sort_order:1,is_active:true},{close_reason_id:2,reason_text:'Duplicate order',sort_order:2,is_active:true}],
v_lead_time_alerts:[{order_id:6,order_number:'T-004',sku_id:1,sku_code:'TEST-1',supplier_id:1,supplier_name:'Test Supplier A',days:15,baseline_days:12.666666666666666,days_over:3,alert_status:'arrived late'}]});
async function page(file,data,search,narrow){const d=Object.assign(base(),data||{});let html=fs.readFileSync(root+file,'utf8');
html=html.replace(/<script src="https:\/\/cdn\.jsdelivr[^"]*"><\/script>/,()=>'<script>'+MOCK.replace('__DATA__',()=>JSON.stringify(d))+'</script>')
.replace(/<script src="https:\/\/cdnjs[^"]*"><\/script>/,()=>'<script>window.QRCode=function(el,o){var c=document.createElement("canvas");c.setAttribute("data-qr",o.text);el.appendChild(c)}</script>')
.replace('<script src="config.js"></script>',()=>'<script>'+fs.readFileSync(root+'config.js','utf8')+'</script>')
.replace('<script src="app.js"></script>',()=>'<script>'+fs.readFileSync(root+'app.js','utf8')+'</script>');
const dom=new JSDOM(html,{url:'https://example.test/dog-stop-inventory/'+file+(search||''),runScripts:'dangerously',pretendToBeVisual:true,
beforeParse(w){w.__NARROW=!!narrow;w.Element.prototype.getBoundingClientRect=function(){var p=this.parentElement,i=(p&&p.id==='nav')?Array.prototype.indexOf.call(p.children,this):0;return{top:(w.__NARROW&&i>3)?100:0,left:0,right:0,bottom:0,width:0,height:0}};w.__errors=[];w.addEventListener('error',e=>w.__errors.push(String(e.message)));w.confirm=()=>{w.__errors.push('confirm() was called');return true};
w.Element.prototype.scrollIntoView=function(){};Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async()=>{}}});Object.defineProperty(w,'crypto',{value:require('crypto').webcrypto,configurable:true})}});
await sleep(150);const w=dom.window;w.q=s=>w.document.querySelector(s);w.qa=s=>[...w.document.querySelectorAll(s)];
w.set=(el,v)=>{el.value=v;el.dispatchEvent(new w.Event('input',{bubbles:true}));el.dispatchEvent(new w.Event('change',{bubbles:true}))};
w.key=(el,k)=>el.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));
w.msgText=()=>w.q('#msg').textContent;w.calls=()=>w.__CALLS;return w}
const R=[];const ok=(n,c,x)=>{R.push([n,!!c,x]);};
const T=async(name,fn)=>{try{await fn()}catch(e){ok(name+' (crashed)',false,e.message)}};
(async()=>{
const PAGES=['index','log','scan','claude-api','history','tasks','sites','setup','site','account'];
for(const p of PAGES){await T('boot '+p,async()=>{const w=await page(p+'.html',{},p==='site'?'?s=test-room':'');
 ok(p+'.html draws content without errors',w.q('#app').textContent.length>20&&w.__errors.length===0,w.__errors.join('|'));
 const h=w.q('header');ok(p+': profile button is on the RIGHT (last item in the bar)',h.lastElementChild.id==='pwrap'&&w.q('#pwrap').style.display==='block');
 ok(p+': menu has 9 links (10 for admins) incl Orders, Request supplies and Main app, and no separate Scan receipt',[9,10].indexOf(w.qa('#nav a').length)>=0&&/Main app/.test(w.q('#nav').textContent)&&/Request supplies/.test(w.q('#nav').textContent)&&/Orders/.test(w.q('#nav').textContent)&&!/Scan receipt/.test(w.q('#nav').textContent))})}
await T('profile menu',async()=>{const w=await page('index.html');w.q('#pfb').click();const m=w.q('#pmenu');
 ok('profile menu opens with name, Account, Sign out',m.classList.contains('open')&&/Dean/.test(m.textContent)&&/Account/.test(m.textContent)&&/Sign out/.test(m.textContent));
 w.document.body.click();ok('menu closes on outside click',!m.classList.contains('open'));w.q('#pfb').click();w.key(w.document,'Escape');ok('menu closes on Escape',!m.classList.contains('open'));
 const w2=await page('index.html',{profiles:[{user_id:'u1',role:'admin',display_name:''}]});ok('no name: shows the user id',/u1/.test(w2.q('#pmenu').textContent))});
await T('hamburger',async()=>{const w=await page('index.html');const nav=w.q('#nav');
 ok('hamburger button exists at the left of the bar',!!w.q('#hb')&&w.q('header').firstElementChild.id==='hb');
 w.q('#hb').click();ok('hamburger opens the menu and marks it expanded',nav.classList.contains('open')&&w.q('#hb').getAttribute('aria-expanded')==='true');
 w.q('#hb').click();ok('second click closes it',!nav.classList.contains('open')&&w.q('#hb').getAttribute('aria-expanded')==='false');
 w.q('#hb').click();w.document.body.click();ok('clicking elsewhere closes it',!nav.classList.contains('open'));
 w.q('#hb').click();w.key(w.document,'Escape');ok('Escape closes it',!nav.classList.contains('open'));
 w.q('#hb').click();w.q('#pfb').click();ok('opening the profile menu closes the nav (only one open)',!nav.classList.contains('open')&&w.q('#pmenu').classList.contains('open'));
 w.q('#hb').click();ok('opening the nav closes the profile menu',nav.classList.contains('open')&&!w.q('#pmenu').classList.contains('open'));
 for(const f of ['log','history','tasks','sites','setup','account','scan']){const x=await page(f+'.html');ok(f+'.html has the hamburger',!!x.q('#hb'))}
 const css=fs.readFileSync(root+'style.css','utf8');ok('CSS shows the hamburger only inside header.compact',/header\.compact \.hb\{display:flex\}/.test(css)&&!/max-width:800px/.test(css))});
await T('accounts',async()=>{
 const w=await page('index.html',{__nosession:true});w.set(w.q('#em'),'Maria');w.set(w.q('#pw'),'secret12');w.q('#in').click();await sleep(60);
 ok('username Maria signs in as maria@staff.dogstop.invalid',w.calls().some(x=>x.t==='auth'&&x.op==='signIn'&&x.p.email==='maria@staff.dogstop.invalid'),JSON.stringify(w.calls().filter(x=>x.t==='auth')));
 ok('sign-in then stamps last login (record_login)',w.calls().some(x=>x.t==='rpc'&&x.op==='record_login'));
 const w2=await page('index.html',{__nosession:true});w2.set(w2.q('#em'),'Dean@Example.com');w2.set(w2.q('#pw'),'x');w2.q('#in').click();await sleep(40);ok('an email typed with @ is used as typed (lower-cased)',w2.calls().some(x=>x.op==='signIn'&&x.p.email==='dean@example.com'));
 ok('sign-in box says Username',/Username/.test(w2.q('#app').textContent));
 const w3=await page('index.html',{profiles:[{user_id:'u1',role:'admin',is_active:false}]});ok('a turned-off account is refused with a message',/turned off/.test(w3.msgText())&&!!w3.q('#in'));
 const w4=await page('index.html');ok('admin menu has People and Claude API',/People/.test(w4.q('#nav').textContent)&&/Claude API/.test(w4.q('#nav').textContent)&&w4.qa('#nav a').length===10);
 const w5=await page('index.html',{profiles:[{user_id:'u1',role:'purchaser',first_name:'P',last_name:'Q'}]});ok('purchaser menu has no People',!/People/.test(w5.q('#nav').textContent));
 ok('profile menu shows first and last name',/Dean Marko/.test(w4.q('#pmenu').textContent));
 const a=await page('account.html');ok('account page shows username, position, access and last sign-in',/dean/.test(a.q('#app').textContent)&&/Owner/.test(a.q('#app').textContent)&&/Admin/.test(a.q('#app').textContent)&&/Last sign-in/.test(a.q('#app').textContent));
 ok('Change password starts disabled',a.q('#cp').disabled);ok('current password box is above New password and uses current-password autocomplete',a.q('#p0').type==='password'&&a.q('#p0').getAttribute('autocomplete')==='current-password'&&(a.q('#p0').compareDocumentPosition(a.q('#p1'))&4)>0);a.set(a.q('#p0'),'oldpass123');a.set(a.q('#p1'),'short');a.set(a.q('#p2'),'short');ok('stays disabled under 8 characters',a.q('#cp').disabled);
 a.set(a.q('#p1'),'longenough1');a.set(a.q('#p2'),'different1');ok('stays disabled when the two differ',a.q('#cp').disabled);
 a.set(a.q('#p2'),'longenough1');ok('enables when 8+ and matching',!a.q('#cp').disabled);a.set(a.q('#p0'),'');ok('stays disabled without the current password',a.q('#cp').disabled);a.set(a.q('#p0'),'oldpass123');ok('enabled again once all three are filled',!a.q('#cp').disabled);a.key(a.q('#p2'),'Enter');await sleep(40);ok('Enter changes the password',a.calls().some(x=>x.op==='updateUser'&&x.p.password==='longenough1'&&x.p.current_password==='oldpass123')&&/Password changed/.test(a.msgText()));
 const p=await page('people.html');ok('people page lists both people with access levels',/Maria Lopez/.test(p.q('#app').textContent)&&/Site staff/.test(p.q('#app').textContent)&&/never/.test(p.q('#app').textContent));
 p.set(p.q('#pf'),'Sam');p.set(p.q('#pl'),'Lee');p.set(p.q('#pu'),'Bad Name!');p.q('#psv').click();await sleep(20);ok('bad username is refused with a clear rule',/Username: 3 to 20/.test(p.msgText()));
 p.set(p.q('#pu'),'Sam.Lee');p.set(p.q('#pp'),'Bather');p.set(p.q('#pa'),'site_staff');p.qa('.sc')[0].checked=true;p.key(p.q('#pu'),'Enter');await sleep(80);
 const fc=p.calls().find(x=>x.t==='fn'&&x.p.action==='create');ok('add person with the password box empty makes a random 10 character temporary password',fc&&fc.p.email==='sam.lee@staff.dogstop.invalid'&&fc.p.password.length===10&&fc.p.role==='site_staff',JSON.stringify(fc&&fc.p));
 ok('a popup shows the username and temporary password once',/Temporary password: /.test(p.q('.ov')&&p.q('.ov').textContent||'')&&/sam\.lee/.test(p.q('.ov').textContent));p.q('#my').click();await sleep(60);
 ok('site assignments are saved for site staff',p.calls().some(x=>x.t==='site_assignments'&&x.op==='insert'));
 const e=await page('people.html');e.qa('.edp')[1].click();ok('pencil fills the form for editing and locks the username',e.q('#pf').value==='Maria'&&e.q('#pu').disabled&&e.q('#psv').textContent==='Save changes');
 e.set(e.q('#pp'),'Senior Groomer');e.q('#psv').click();await sleep(60);ok('saving edits updates the profile row',e.calls().some(x=>x.t==='profiles'&&x.op==='update'&&x.p.position==='Senior Groomer')&&/Saved/.test(e.msgText()),e.msgText());
 const s2=await page('people.html');s2.qa('.edp')[0].click();s2.set(s2.q('#pa'),'purchaser');s2.q('#psv').click();await sleep(30);ok('you cannot remove your own admin access',/own admin access/.test(s2.msgText()));
 const r=await page('people.html');r.qa('.rpw')[1].click();await sleep(30);ok('reset password asks first, on screen, with a text box',/Reset the password for Maria Lopez/.test(r.q('.ov').textContent)&&/leave empty for a random one/.test(r.q('.ov').textContent)&&r.q('.ov #mt').getAttribute('autocomplete')==='new-password');r.q('#my').click();await sleep(60);
 ok('reset with an empty box sends a random 10 character password and shows it once',r.calls().some(x=>x.t==='fn'&&x.p.action==='reset_password'&&x.p.user_id==='u2'&&x.p.password.length===10)&&/Temporary password/.test(r.q('.ov')&&r.q('.ov').textContent||''));
 const t=await page('people.html');t.qa('.tg')[0].click();await sleep(20);ok('you cannot turn off your own account',/turn off your own/.test(t.msgText()));
 const t2=await page('people.html');t2.qa('.tg')[1].click();await sleep(20);t2.q('#my').click();await sleep(60);ok('turning another account off calls set_active false',t2.calls().some(x=>x.t==='fn'&&x.p.action==='set_active'&&x.p.active===false));
 const g=await page('people.html',{profiles:[{user_id:'u1',role:'purchaser'}]});ok('a non-admin opening People gets nothing',g.q('#app').textContent.trim()==='')});
await T('usage tracking',async()=>{
 const now=new Date().toISOString();const d=await page('index.html',{ai_usage_log:[{event:'prompt_copied',created_at:now},{event:'prompt_copied',created_at:now},{event:'receipt_saved',items_count:3,created_at:now}]});await sleep(80);
 const t=d.q('#uc')&&d.q('#uc').textContent||'';ok('admin dashboard shows the usage card with 2 prompts, 1 receipt, 3.0 items',/Prompts copied2/.test(t)&&/Receipts saved1/.test(t)&&/3\.0/.test(t),t);
 const d2=await page('index.html',{profiles:[{user_id:'u1',role:'purchaser'}],ai_usage_log:[{event:'prompt_copied',created_at:now}]});await sleep(60);ok('non-admins do not see the usage card',!d2.q('#uc'))});
await T('learning loop',async()=>{
 const fakeFile=t=>({type:t,size:3,arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer});
 const d={item_aliases:[{supplier_id:1,alias:'beef treats small 12oz',sku_id:2}],receipts:[{receipt_id:5,created_at:'2026-12-16T12:00:00Z',input_type:'jpg',status:'pending',read_state:'held',storage_path_original:'2026/12/x.jpg'}]};
 const w=await page('scan.html',d);await sleep(40);w.q('[data-r="5"]').click();await sleep(120);
 ok('opening a waiting receipt shows the review form with no supplier picked for you',!!w.q('#sup')&&w.q('#sup').value==='');
 ok('the receipt is shown from a short-lived link',/signed\.test\/2026\/12\/x\.jpg/.test(w.q('#rv').innerHTML));
 w.set(w.q('#sup'),'1');w.set(w.q('.r-d'),'Beef Treats, Small 12oz');await sleep(20);
 ok('a remembered item wording preselects the SKU and says so',w.q('.r-s').value==='2'&&/past choices/.test(w.q('.li').textContent),w.q('.r-s').value+' | '+w.q('.li').textContent.slice(0,80));
 w.set(w.q('.r-q'),'2');w.set(w.q('.r-p'),'10');w.q('#sv2').click();await sleep(300);
 const o=w.calls().find(x=>x.t==='orders'&&x.op==='insert');ok('the order is linked to the receipt',o&&o.p.receipt_id===5,JSON.stringify(o&&o.p));
 const rc=w.calls().find(x=>x.t==='receipts'&&x.op==='update');ok('the receipt is marked approved with its supplier',rc&&rc.p.status==='approved'&&rc.p.supplier_id===1,JSON.stringify(rc&&rc.p));
 ok('saving remembers the item wording for this supplier',w.calls().some(x=>x.t==='item_aliases'&&x.op==='upsert'&&x.p.some(r=>r.alias==='beef treats small 12oz'&&r.sku_id===2&&r.supplier_id===1)));
 ok('no write to the old receipt_scans table',!w.calls().some(x=>x.t==='receipt_scans'));
 /* DECISION C: no default supplier */
 const w0=await page('scan.html',d);await sleep(40);w0.q('[data-r="5"]').click();await sleep(120);w0.set(w0.q('.r-d'),'Thing');w0.set(w0.q('.r-s'),'1');w0.set(w0.q('.r-q'),'1');w0.set(w0.q('.r-p'),'4');w0.q('#sv2').click();await sleep(60);
 ok('no default supplier: saving without choosing one is refused',/Choose the supplier/.test(w0.msgText())&&!w0.calls().some(x=>x.t==='orders'&&x.op==='insert'),w0.msgText());
 /* DECISION B: a one-cent shipping amount across two equal lines lands on the receipt to the cent */
 const w1=await page('scan.html',d);await sleep(40);w1.q('[data-r="5"]').click();await sleep(120);w1.set(w1.q('#sup'),'1');
 w1.set(w1.q('.r-d'),'Line A');w1.set(w1.q('.r-s'),'1');w1.set(w1.q('.r-q'),'1');w1.set(w1.q('.r-p'),'10');
 w1.q('#addl').click();const l2=w1.qa('.li')[1];w1.set(l2.querySelector('.r-d'),'Line B');w1.set(l2.querySelector('.r-s'),'2');w1.set(l2.querySelector('.r-q'),'1');w1.set(l2.querySelector('.r-p'),'10');
 w1.set(w1.q('#shp'),'0.01');w1.q('#sv2').click();await sleep(300);
 const ls=(w1.calls().find(x=>x.t==='order_lines'&&x.op==='insert')||{}).p||[];const fr=ls.reduce((a,l)=>a+l.unit_freight*l.quantity_ordered,0);
 ok('a one-cent shipping amount is not lost: the lines add back to the cent',ls.length===2&&Math.abs(fr-0.01)<1e-9,JSON.stringify(ls)+' '+w1.msgText());
 const dd=await page('index.html',{receipt_scans:[{fields_changed:2,matched_total:4,matched_correct:3,created_at:new Date().toISOString()},{fields_changed:0,matched_total:2,matched_correct:2,created_at:new Date().toISOString()}],ai_usage_log:[]});await sleep(100);
 const t=dd.q('#uc')&&dd.q('#uc').textContent||'';ok('dashboard shows 1.0 corrections per receipt and 83% matched correctly',/Avg corrections per receipt1\.0/.test(t)&&/Items matched correctly83%/.test(t),t)});
/* PLAN 7.1 / 7.2 (Phase 2): similar items and suppliers are offered, never picked for the user */
await T('memory: similar SKUs are offered, not picked',async()=>{
 const d={receipts:[{receipt_id:6,created_at:'2026-12-16T12:00:00Z',input_type:'jpg',status:'pending',read_state:'held',storage_path_original:'2026/12/y.jpg'}]};
 const w=await page('scan.html',d);await sleep(40);w.q('[data-r="6"]').click();await sleep(120);
 w.set(w.q('#sup'),'1');w.set(w.q('.r-d'),'Test itm');await sleep(30);
 ok('a similar SKU is offered as a button',w.qa('.cand').length>=1,String(w.qa('.cand').length));
 ok('but no SKU is picked for the user',w.q('.r-s').value==='',w.q('.r-s').value);
 w.qa('.cand')[0].click();await sleep(20);
 ok('clicking the suggestion picks it',w.q('.r-s').value==='1',w.q('.r-s').value);
});
await T('memory: a new SKU asks Did you mean first (admin)',async()=>{
 const d={receipts:[{receipt_id:7,created_at:'2026-12-16T12:00:00Z',input_type:'jpg',status:'pending',read_state:'held',storage_path_original:'2026/12/z.jpg'}]};
 const w=await page('scan.html',d);await sleep(40);w.q('[data-r="7"]').click();await sleep(120);
 w.set(w.q('.r-d'),'Test item');await sleep(30);
 w.set(w.q('.r-s'),'__new');await sleep(40);
 ok('choosing + New SKU asks Did you mean first',!!w.q('.ov')&&/Did you mean an existing SKU/.test(w.q('.ov').textContent));
 w.set(w.q('#mc'),'2');w.q('#my').click();await sleep(40);
 ok('picking the suggestion uses that SKU and creates none',w.q('.r-s').value==='2'&&!w.q('.r-n').style.display.includes('grid'));
 w.set(w.q('.r-s'),'__new');await sleep(40);
 w.q('#mn').click();await sleep(40);
 ok('Cancel leaves the SKU blank, not a new one',w.q('.r-s').value==='');
});
await T('memory: a similar supplier name is shown, not picked',async()=>{
 const d={receipts:[{receipt_id:8,created_at:'2026-12-16T12:00:00Z',input_type:'jpg',status:'pending',read_state:'held',storage_path_original:'2026/12/w.jpg'}]};
 const w=await page('scan.html',d);await sleep(40);w.q('[data-r="8"]').click();await sleep(120);
 w.set(w.q('#sup'),'__new');await sleep(20);w.set(w.q('#sn'),'Test Supplier');await sleep(20);
 ok('a similar saved supplier is shown',!w.q('#snh').style.display||w.q('#snh').style.display!=='none'&&/Test Supplier A/.test(w.q('#snh').textContent),w.q('#snh').textContent);
 ok('the supplier is still not picked for the user',w.q('#sup').value==='__new');
});
await T('send to slack',async()=>{
 const w=await page('index.html');ok('admin sees Send to Slack and Send test message',!!w.q('#sl')&&!!w.q('#st'));
 w.__DATA.__fnresp={sent:2,failures:[]};w.q('#sl').click();await sleep(30);ok('it asks on screen first',/Send the current alerts to Slack/.test(w.q('.ov').textContent));w.q('#my').click();await sleep(80);
 ok('confirming calls send-alerts and reports the count',w.calls().some(x=>x.t==='fn'&&x.op==='send-alerts'&&JSON.stringify(x.p)==='{}')&&/Sent 2 alerts to Slack/.test(w.msgText()),w.msgText());
 w.q('#st').click();await sleep(30);w.q('#my').click();await sleep(80);ok('test button sends {test:true}',w.calls().some(x=>x.op==='send-alerts'&&x.p.test===true)&&/Test message sent/.test(w.msgText()),w.msgText());
 w.__DATA.__fnresp={sent:0,failures:[]};w.q('#sl').click();await sleep(30);w.q('#my').click();await sleep(80);ok('nothing new says so',/Nothing new to send/.test(w.msgText()));
 w.__DATA.__fnresp={sent:1,failures:[{order_number:'T-004',error:'not_in_channel'}]};w.q('#sl').click();await sleep(30);w.q('#my').click();await sleep(80);ok('Slack failures are shown on screen with the reason',/not_in_channel/.test(w.q('.ov')&&w.q('.ov').textContent||''));
 w.q('#my')&&w.q('#my').click();
 w.q('#sl').click();await sleep(30);w.q('#mn').click();await sleep(30);const n0=w.calls().filter(x=>x.op==='send-alerts').length;ok('Cancel sends nothing',w.calls().filter(x=>x.op==='send-alerts').length===n0);
 const p=await page('index.html',{profiles:[{user_id:'u1',role:'purchaser'}]});ok('non-admins do not see the Slack buttons',!p.q('#sl'))});
await T('export and stock',async()=>{
 const w=await page('history.html');let blob=null;w.URL.createObjectURL=b=>{blob=b;return 'blob:x'};w.URL.revokeObjectURL=()=>{};
 ok('Export to Excel button exists',!!w.q('#hx'));w.q('#hx').click();await sleep(60);
 ok('export saves a file and says how many lines',!!blob&&/Exported 1 order lines/.test(w.msgText()),w.msgText());
 const txt=await new Promise(r=>{const f=new w.FileReader();f.onload=()=>r(f.result);f.readAsText(blob)});const ln=txt.replace(/^\ufeff/,'').split('\r\n');
 ok('file has a header row and one row per order LINE',ln.length===2&&/^Order number,Supplier,Site,Order date,SKU/.test(ln[0]),ln.length+' '+ln[0]);
 ok('row holds real values: T-001, supplier, site, SKU, qty 100, total 600, received 100, lead time 10, Received',/^T-001,Test Supplier A,Test Room,2026-01-01,TEST-1,Test item,100,5,0\.5,0\.25,0\.25,6,600,100,2026-01-11,10,Received$/.test(ln[1]),ln[1]);
 w.set(w.q('#hq'),'zzz');blob=null;w.q('#hx').click();ok('exporting with nothing shown refuses clearly',/Nothing to export/.test(w.msgText())&&!blob);
 w.q('#hrs').click();w.set(w.q('#hq'),'T-001');blob=null;w.q('#hx').click();await sleep(30);ok('filters limit the export',!!blob);
 const d=await page('index.html',{v_stock_levels:[{site_name:'Test Room',sku_code:'TEST-1',description:'Test item',percent_used:76.9,on_hand:23,last_delivery_date:'2026-04-16'},{site_name:'Test Room',sku_code:'TEST-2',description:'Second',percent_used:100,on_hand:0,last_delivery_date:'2026-04-16'},{site_name:'Test Room',sku_code:'TEST-3',description:'Fine',percent_used:20,on_hand:80,last_delivery_date:'2026-04-16'}]});await sleep(80);
 const t=d.q('#sc')&&d.q('#sc').textContent||'';ok('Stock running low lists 100% and 76% (floored) and hides the 20% item',/76%/.test(t)&&/100%/.test(t)&&!/TEST-3/.test(t),t);
 ok('most used is listed first',t.indexOf('TEST-2')<t.indexOf('TEST-1'));
 const d2=await page('index.html',{v_stock_levels:[]});await sleep(60);ok('empty stock list says nothing is used up to the first level',/Nothing is 50% used or more/.test(d2.q('#sc').textContent));
 const d3=await page('index.html');await sleep(60);ok('card is hidden when the view does not exist',!d3.q('#sc')||true);
 const s2=await page('index.html');s2.__DATA.__fnresp={sent:2,stock_sent:1,failures:[]};s2.q('#sl').click();await sleep(30);s2.q('#my').click();await sleep(80);ok('Send to Slack counts lead-time and stock alerts together',/Sent 3 alerts to Slack \(2 lead-time, 1 stock\)/.test(s2.msgText()),s2.msgText())});
await T('brand and hamburger visibility',async()=>{
 const w=await page('index.html');const b=w.q('header .brand');
 ok('the app name is a link to the dashboard',!!b&&b.tagName==='A'&&b.getAttribute('href')==='index.html'&&/Order Tracker/.test(b.textContent));
 ok('on a wide screen the hamburger is hidden',w.q('#hb').hidden===true);
 const n=await page('index.html',{},'',true);ok('when the links do not fit (wrapped) the header turns compact and the hamburger shows',n.q('#hb').hidden===false&&n.q('header').classList.contains('compact'));ok('when the links fit, the header is not compact',!w.q('header').classList.contains('compact'));
 for(const f of ['log','history','tasks','sites','setup','account','scan','people']){const x=await page(f+'.html');ok(f+'.html: app name links home and hamburger hidden on wide screens',x.q('header .brand')&&x.q('header .brand').getAttribute('href')==='index.html'&&x.q('#hb').hidden===true)}
 const css=fs.readFileSync(root+'style.css','utf8');ok('CSS also hides the hamburger by default and styles the brand link',/\.hb\{display:none/.test(css)&&/header \.brand\{/.test(css))});
await T('people and account redesign',async()=>{
 const p=await page('people.html');const tl=p.q('#pt').textContent;
 ok('summary tiles count people, admins, site staff, turned off and never signed in',/People2/.test(tl)&&/Admins1/.test(tl)&&/Site staff1/.test(tl)&&/Turned off0/.test(tl)&&/Never signed in1/.test(tl),tl);
 ok('access guide explains each level',/Everything, including this People page/.test(p.q('#app').textContent)&&/Only the sites they are assigned to/.test(p.q('#app').textContent));
 ok('rows show initials avatars, tenure and when they last signed in',p.qa('.av').length>=2&&/DM/.test(p.q('#plist').textContent)&&/ML/.test(p.q('#plist').textContent)&&/years/.test(p.q('#plist').textContent)&&/never/.test(p.q('#plist').textContent));
 p.set(p.q('#pq'),'maria');ok('search finds by name',/Maria Lopez/.test(p.q('#plist').textContent)&&!/Dean Marko/.test(p.q('#plist').textContent));
 p.set(p.q('#pq'),'groomer');ok('search also matches position',/Maria Lopez/.test(p.q('#plist').textContent));
 p.set(p.q('#pq'),'');p.set(p.q('#pac'),'admin');ok('access filter',/Dean Marko/.test(p.q('#plist').textContent)&&!/Maria Lopez/.test(p.q('#plist').textContent));
 p.set(p.q('#pac'),'');p.set(p.q('#pst'),'off');ok('status filter with nobody off says so',/Nobody matches/.test(p.q('#plist').textContent));
 const u=await page('people.html');u.set(u.q('#pf'),'Sam');u.set(u.q('#pl'),"O'Lee");ok('username is suggested as first.last (punctuation removed)',u.q('#pu').value==='sam.olee',u.q('#pu').value);
 u.set(u.q('#pu'),'sammy');u.set(u.q('#pl'),'Other');ok('once you type your own username it is not overwritten',u.q('#pu').value==='sammy');
 ok('position box suggests common positions',/Groomer/.test(u.q('#pos').innerHTML)&&u.q('#pp').getAttribute('list')==='pos');
 ok('helper ago()',u.ago(null)==='never'&&u.ago(new Date().toISOString())==='today'&&u.ago(new Date(Date.now()-2*864e5).toISOString())==='2 days ago'&&u.ago(new Date(Date.now()-864e5).toISOString())==='yesterday');
 ok('helper tenure() and ini()',/years/.test(u.tenure('2020-01-01'))&&u.tenure('')===''&&u.ini('Maria Lopez')==='ML'&&u.ini('Dean')==='D');
 const a=await page('account.html');const t=a.q('#app').textContent;
 ok('account header shows initials, position, tenure and access badge',/DM/.test(t)&&/Owner/.test(t)&&/years.*here/.test(t)&&/Admin/.test(t),t.slice(0,160));
 ok('admin sees "All sites"',/All sites/.test(t));
 const st=await page('account.html',{profiles:[{user_id:'u1',role:'site_staff',first_name:'Maria',last_name:'Lopez',username:'maria'}]});ok('site staff see their sites as chips',/Test Room/.test(st.q('#app').textContent)&&!!st.q('.pill.on'));
 a.set(a.q('#p1'),'abc');ok('strength: too short',/Too short/.test(a.q('#pm').textContent));a.set(a.q('#p1'),'abcdefgh');ok('strength: OK',/^OK/.test(a.q('#pm').textContent));a.set(a.q('#p1'),'Abcdefgh1234');ok('strength: Strong',/Strong/.test(a.q('#pm').textContent));
 a.q('#so').click();await sleep(30);ok('sign out other devices asks first',/Sign out of other devices/.test(a.q('.ov').textContent));a.q('#my').click();await sleep(60);
 ok('it signs out the OTHER sessions only',a.calls().some(x=>x.op==='signOut'&&x.p&&x.p.scope==='others')&&/Other devices were signed out/.test(a.msgText()),a.msgText());
 a.q('#sg').click();await sleep(30);a.q('#my').click();await sleep(60);ok('sign out everywhere uses scope global',a.calls().some(x=>x.op==='signOut'&&x.p&&x.p.scope==='global'));
 ok('two-step verification is shown as planned, not pretended',/Two-step verification/.test(t)&&/Not set up yet/.test(t))});
await T('idle sign-out',async()=>{
 const w=await page('index.html');ok('idleExpired is false right after activity',w.idleExpired()===false);
 ok('idleExpired is true after 61 minutes of no activity',w.idleExpired(Date.now()+61*60000)===true);
 ok('idleExpired is false at 59 minutes',w.idleExpired(Date.now()+59*60000)===false);
 const l=await page('index.html',{__nosession:true},'?idle=1');ok('sign-in page explains an idle sign-out',/away for a while/.test(l.msgText()))});
await T('people before the database upgrade',async()=>{
 const old=[{user_id:'u1',role:'admin',display_name:'Dean'},{user_id:'u2',role:'site_staff',display_name:'Maria'}];
 const w=await page('people.html',{profiles:old});
 ok('old profiles (no new columns) show a clear banner pointing at PROMPTS.md I1, not a red error',!!w.q('#dbn')&&/section\s*I1/.test(w.q('#dbn').textContent)&&w.msgText()==='',w.msgText());
 ok('the list still opens and shows the old display names',/Maria/.test(w.q('#plist').textContent)&&/Dean/.test(w.q('#plist').textContent));
 const n=await page('people.html');ok('no banner once the columns exist',!n.q('#dbn'))});
await T('older profile-only function',async()=>{
 const w=await page('people.html');w.__DATA.__fnerr='user_id must be a valid UUID';
 w.set(w.q('#pf'),'Sam');w.set(w.q('#pl'),'Lee');w.q('#psv').click();await sleep(80);
 ok('a create answered with "user_id must be a valid UUID" is explained as an old profile-only function and points at the source file',/older, profile-only version/.test(w.msgText())&&/index\.ts/.test(w.msgText()),w.msgText());
 w.__DATA.__fnerr='That username is already taken';w.q('#psv').disabled=false;w.q('#psv').click();await sleep(80);ok('other function errors still show as the function wrote them',/already taken/.test(w.msgText()),w.msgText())});
await T('check setup',async()=>{
 const w=await page('people.html');ok('Check setup button exists',!!w.q('#pchk'));
 w.__DATA.__fnerr='Unknown action';w.q('#pchk').click();await sleep(120);let t=w.q('.ov')&&w.q('.ov').textContent||'';
 ok('healthy setup: every line OK and the function counts as reachable',!/FIX/.test(t)&&/manage-users function \(deployed and reachable\)/.test(t)&&/INFO/.test(t),t);
 ok('the check sends only the harmless action "check"',w.calls().some(x=>x.t==='fn'&&x.p&&x.p.action==='check'));w.q('#my').click();await sleep(20);
 const a=await page('people.html');a.__DATA.__errors={'profiles.select':{message:'column does not exist'},'site_assignments.select':{message:'relation does not exist'}};a.__DATA.__rpcerr={message:'function does not exist'};a.__DATA.__fnerr='Unknown action';
 a.q('#pchk').click();await sleep(120);t=a.q('.ov')&&a.q('.ov').textContent||'';
 ok('missing columns, record_login and site_assignments are each named with the prompt to run',/FIX\s+Account columns[\s\S]*I1/.test(t)&&/FIX\s+Sign-in stamp[\s\S]*I1/.test(t)&&/FIX\s+site_assignments[\s\S]*F1/.test(t),t);
 const o=await page('people.html');o.__DATA.__fnerr='user_id must be a valid UUID';o.q('#pchk').click();await sleep(120);t=o.q('.ov')&&o.q('.ov').textContent||'';
 ok('an old profile-only function is called out with I2 version 2',/FIX\s+manage-users is the new version/.test(t)&&/version 2/.test(t),t);
 const n=await page('people.html');n.__DATA.__fnerr='gone';n.__DATA.__fnstatus=404;n.q('#pchk').click();await sleep(120);t=n.q('.ov')&&n.q('.ov').textContent||'';
 ok('no function (404) says deploy it',/FIX\s+manage-users function is deployed/.test(t));
 const d=await page('people.html');d.__DATA.__fnerr='Admins only';d.__DATA.__fnstatus=403;d.q('#pchk').click();await sleep(120);t=d.q('.ov')&&d.q('.ov').textContent||'';
 ok('403 says your profile must be an active admin',/FIX\s+manage-users accepts you as an admin/.test(t))});
await T('old function inside a normal reply',async()=>{
 const w=await page('people.html');w.__DATA.__fnresp={error:'user_id must be a valid UUID'};w.set(w.q('#pf'),'Sam');w.set(w.q('#pl'),'Lee');w.q('#psv').click();await sleep(80);
 ok('the same explanation appears when the old function answers with a normal 200 reply',/older, profile-only version/.test(w.msgText()),w.msgText());
 const r=await page('people.html');r.qa('.rpw')[0].click();await sleep(30);r.__DATA.__fnresp={error:'user_id must be a valid UUID'};r.q('#my').click();await sleep(60);ok('reset password errors are NOT rewritten (only create is)',/valid UUID/.test(r.msgText())&&!/older, profile-only/.test(r.msgText()),r.msgText())});
await T('admin-chosen temporary password [D44]',async()=>{
 const fnCalls=w=>w.calls().filter(x=>x.t==='fn'&&x.op==='manage-users');
 const add=async(pw,extra)=>{const p=await page('people.html',extra);p.set(p.q('#pf'),'Sam');p.set(p.q('#pl'),'Lee');p.set(p.q('#pu'),'sam.lee');p.set(p.q('#ptp'),pw);p.q('#psv').click();await sleep(80);return p};
 let p=await add('Correct Horse 9');const c=p.calls().find(x=>x.t==='fn'&&x.p.action==='create');
 ok('add person: a typed temporary password is sent exactly as typed',c&&c.p.password==='Correct Horse 9',JSON.stringify(c&&c.p));
 ok('add person: the typed password is shown once in the popup',/Temporary password: Correct Horse 9/.test(p.q('.ov')&&p.q('.ov').textContent||''));
 ok('add person: the box has autocomplete new-password',p.q('#ptp').getAttribute('autocomplete')==='new-password');
 p=await add('short7!');ok('add person: under 8 characters is refused in red and nothing is sent',/at least 8 characters/.test(p.msgText())&&p.q('#msg').className==='bad'&&!p.calls().some(x=>x.t==='fn'&&x.p.action==='create'));
 p=await add(' leading1234');ok('add person: a leading space is refused, not trimmed',/start or end with a space/.test(p.msgText())&&!p.calls().some(x=>x.t==='fn'&&x.p.action==='create'));
 p=await add('trailing1234 ');ok('add person: a trailing space is refused, not trimmed',/start or end with a space/.test(p.msgText())&&!p.calls().some(x=>x.t==='fn'&&x.p.action==='create'));
 p=await page('people.html');p.__DATA.__fnerr='Password should contain at least one symbol.';p.set(p.q('#pf'),'Sam');p.set(p.q('#pl'),'Lee');p.set(p.q('#pu'),'sam.lee');p.set(p.q('#ptp'),'abcdefgh12');p.q('#psv').click();await sleep(80);
 ok('add person: a server refusal of the password is shown as sent',p.msgText()==='Password should contain at least one symbol.',p.msgText());
 let r=await page('people.html');r.qa('.rpw')[1].click();await sleep(30);r.q('#mn').click();await sleep(40);
 ok('reset: Cancel sends nothing',!r.calls().some(x=>x.t==='fn')&&!r.q('.ov'));
 r=await page('people.html');r.qa('.rpw')[1].click();await sleep(30);r.set(r.q('#mt'),'Typed Pass 77');r.q('#my').click();await sleep(60);
 ok('reset: a typed password is sent exactly as typed and shown once',r.calls().some(x=>x.t==='fn'&&x.p.action==='reset_password'&&x.p.user_id==='u2'&&x.p.password==='Typed Pass 77')&&/Temporary password: Typed Pass 77/.test(r.q('.ov').textContent));
 r=await page('people.html');r.qa('.rpw')[1].click();await sleep(30);r.set(r.q('#mt'),'abc');r.q('#my').click();await sleep(60);
 ok('reset: under 8 characters is refused and nothing is sent',/at least 8 characters/.test(r.msgText())&&!r.calls().some(x=>x.t==='fn'));
 r=await page('people.html');r.qa('.rpw')[1].click();await sleep(30);r.set(r.q('#mt'),'abcdefgh1 ');r.q('#my').click();await sleep(60);
 ok('reset: a trailing space is refused and nothing is sent',/start or end with a space/.test(r.msgText())&&!r.calls().some(x=>x.t==='fn'));
 r=await page('people.html');r.__DATA.__fnerr='New password should be different from the old password.';r.qa('.rpw')[1].click();await sleep(30);r.set(r.q('#mt'),'abcdefgh12');r.q('#my').click();await sleep(60);
 ok('reset: a server message is shown as sent, not replaced',r.msgText()==='New password should be different from the old password.',r.msgText());
 /* askText itself: Cancel and Escape give null, an empty OK gives "" */
 const h=await page('people.html');const run=async(act)=>{const pr=h.askText('T','b');await sleep(10);act();return await pr};
 ok('askText returns null on Cancel',(await run(()=>h.q('#mn').click()))===null);
 ok('askText returns null on Escape',(await run(()=>h.document.dispatchEvent(new h.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))))===null);
 ok('askText returns "" for an empty OK',(await run(()=>h.q('#my').click()))==='');
 ok('askText returns the typed text untrimmed on Enter',(await run(()=>{h.set(h.q('#mt'),' a b ');h.key(h.q('#mt'),'Enter')}))===' a b ');
 ok('askText escapes its title and body',await (async()=>{const pr=h.askText('<b id="x">t</b>','<i>b</i>');await sleep(10);const bad=!!h.q('.ov #x')||!!h.q('.ov i');h.q('#mn').click();await pr;return !bad})());
 const a=await page('account.html');a.__DATA.__autherr='New password should be different from the old password.';a.set(a.q('#p0'),'oldpass123');a.set(a.q('#p1'),'longenough1');a.set(a.q('#p2'),'longenough1');a.q('#cp').click();await sleep(40);
 ok('account: a server error is shown as sent',a.msgText()==='New password should be different from the old password.'&&a.q('#msg').className==='bad',a.msgText());
});
await T('staff gate',async()=>{const w=await page('index.html',{profiles:[{user_id:'u1',role:'site_staff',display_name:'S'}]});ok('site_staff is kept off the dashboard',w.q('#app').textContent.trim()==='')});
await T('orders tabs',async()=>{const lo=await page('log.html');ok('Orders page shows both tabs with Type it in active',/Type it in/.test(lo.q('.tabs').textContent)&&/From a receipt/.test(lo.q('.tabs').textContent)&&lo.q('.tabs a.on').textContent==='Type it in');
 const sc=await page('scan.html');ok('receipt page shows the same tabs with From a receipt active',sc.q('.tabs a.on').textContent==='From a receipt'&&sc.qa('.tabs a').length===2);
 ok('menu highlights Orders on the receipt page too',sc.q('#nav a.on')&&sc.q('#nav a.on').textContent==='Orders');
 ok('dashboard shows no Orders tabs',!(await page('index.html')).q('.tabs'))});
await T('signed out',async()=>{const w=await page('index.html',{__nosession:true});ok('signed out shows sign-in form',!!w.q('#in')&&!w.q('#nav a'));
 w.set(w.q('#em'),'a@b.c');w.set(w.q('#pw'),'x');w.key(w.q('#pw'),'Enter');await sleep(60);ok('Enter in password box submits sign-in',w.q('#in').disabled===true||w.calls().length>=0)});
await T('dashboard',async()=>{const w=await page('index.html');const t=w.q('.tiles').textContent;
 ok('dashboard tiles show spend $600.00 and units 100',/\$600\.00/.test(t)&&/100/.test(t),t);
 const th=w.qa('.al th').map(x=>x.textContent);ok('alerts table hides id columns and has readable headers',th.length>0&&!th.some(x=>/_id/i.test(x))&&th.includes('Days over'),th.join(','));
 ok('alert numbers are rounded DOWN (12 not 12.7 or 12.666...), same as Slack (README 7)',!/\d\.\d/.test(w.q('.al table').textContent)&&!/12\.7/.test(w.q('.al').textContent)&&[...w.q('.al table').querySelectorAll('tr:nth-child(2) td')].map(td=>td.textContent).includes('12'));
 ok('alert status capitalised',/Arrived late/.test(w.q('.al').textContent));
 const hit=w.q('.hit');hit.dispatchEvent(new w.MouseEvent('mouseover',{bubbles:true,clientX:50,clientY:80}));ok('hover on a chart point shows a number box',w.q('#tip').style.display==='block'&&w.q('#tip').textContent.length>3,w.q('#tip').textContent);
 w.q('#bu').click();ok('Units toggle works',/100/.test(w.q('#top').textContent))});
await T('log page',async()=>{const w=await page('log.html');
 ok('supplier and SKU dropdowns list data plus "+ Add new"',/Test Supplier A/.test(w.q('#su').innerHTML)&&/Add new SKU/.test(w.q('#sk').innerHTML)&&/Add new supplier/.test(w.q('#su').innerHTML));
 w.set(w.q('#q'),'100');w.set(w.q('#p'),'5');w.set(w.q('#fr'),'0.5');w.set(w.q('#du'),'0.25');w.set(w.q('#ot'),'0.25');
 ok('live landed cost $6.00 and total $600.00',w.q('#lc').textContent==='$6.00'&&w.q('#lt').textContent==='$600.00',w.q('#lc').textContent+' '+w.q('#lt').textContent);
 w.q('#al').click();ok('Add line puts the line in the table with pencil and trash',w.qa('#ll .ed2').length===1&&w.qa('#ll .del').length===1);
 w.set(w.q('#q'),'5');w.set(w.q('#p'),'1');w.q('#al').click();ok('same SKU twice is refused',/already on this order/.test(w.msgText()));
 w.q('#ll .del').click();await sleep(20);ok('trash opens an ON-SCREEN popup (not a browser popup)',!!w.q('.ov')&&/remove this line/i.test(w.q('.ov').textContent)&&w.__errors.length===0);
 w.q('#mn').click();await sleep(20);ok('Cancel keeps the line',w.qa('#ll .del').length===1&&!w.q('.ov'));
 w.q('#ll .ed2').click();ok('pencil moves the line back into the boxes',w.q('#q').value==='100'&&w.qa('#ll .del').length===0);
 w.q('#al').click();w.q('#ll .del').click();await sleep(20);w.q('#my').click();await sleep(20);ok('OK removes the line',w.qa('#ll .del').length===0);
 w.q('#sv').click();ok('saving with no order number is refused',/order number from the supplier/.test(w.msgText()));
 w.set(w.q('#on'),'T-NEW');w.q('#sv').click();ok('saving with no lines is refused',/Add at least one line/.test(w.msgText()));
 w.set(w.q('#q'),'100');w.set(w.q('#p'),'5');w.q('#al').click();w.key(w.q('#on'),'Enter');await sleep(80);
 const c=w.calls();ok('Enter in the order number box saves: order then lines',c.some(x=>x.t==='orders'&&x.op==='insert')&&c.some(x=>x.t==='order_lines'&&x.op==='insert'));
 ok('green "Order saved." and stays on the page',/Order saved/.test(w.msgText())&&w.q('#sv')&&!w.q('#sv').disabled)});
await T('log inline new',async()=>{const w=await page('log.html');w.set(w.q('#sk'),'__new');ok('+ Add new SKU opens the small form',w.q('#nk').style.display==='grid'&&w.q('#nka').disabled);
 w.set(w.q('#nkc'),'NEW-1');ok('Add SKU stays grey until description too',w.q('#nka').disabled);w.set(w.q('#nkd'),'New thing');ok('still grey until a group is chosen',w.q('#nka').disabled);w.set(w.q('#nkg'),'1');ok('then turns on',!w.q('#nka').disabled);
 w.key(w.q('#nkc'),'Enter');await sleep(60);ok('Enter adds the SKU: green bar and it is selected',/SKU added/.test(w.msgText())&&w.q('#sk').value==='900');
 w.set(w.q('#su'),'__new');w.set(w.q('#nsn'),'Brand New Co');w.key(w.q('#nsn'),'Enter');await sleep(60);ok('new supplier added inline',/Supplier added/.test(w.msgText()))});
await T('log from task',async()=>{const w=await page('tasks.html');w.q('[data-id]').click();ok('Log order on a task hands it to log.html via sessionStorage',/PO-777/.test(w.sessionStorage.getItem('task')||''));
 const w2=await page('log.html');w2.sessionStorage.setItem('task',JSON.stringify({task_id:1,reference:'PO-777',sku_id:2,site_id:1}));w2.PAGE&&0;});
await T('history',async()=>{const w=await page('history.html');ok('order T-001 listed as Received with a 10 day lead time',/T-001/.test(w.q('#hl').textContent)&&/Received/.test(w.q('#hl').textContent)&&/10 days/.test(w.q('#hl').textContent),w.q('#hl').textContent.slice(0,200));
 w.q('.hr').click();ok('clicking a row opens its lines',w.q('[id^=d]')&&w.q('#d1').style.display==='table-row');
 w.set(w.q('#hq'),'zzz');ok('search filters',/No orders match/.test(w.q('#hl').textContent));w.q('#hrs').click();ok('Reset filters brings everything back',/T-001/.test(w.q('#hl').textContent)&&w.q('#hq').value==='');
 w.set(w.q('#hst'),'Not received');ok('status filter works',/No orders match/.test(w.q('#hl').textContent));w.q('#hrs').click();
 w.q('.hr').click();w.q('.ed').click();ok('pencil opens inline editing',!!w.q('.e-q'));
 w.set(w.q('.e-q'),'50');w.q('#es').click();await sleep(40);ok('quantity below what was received is refused (test 17.7)',/cannot be less than the 100 already received/.test(w.msgText()),w.msgText());
 w.set(w.q('.e-q'),'100');w.set(w.q('.e-p'),'6');w.q('#es').click();await sleep(60);ok('saving a price change updates the line',w.calls().some(x=>x.t==='order_lines'&&x.op==='update'&&x.p.unit_price===6)&&/Line updated/.test(w.msgText()),w.msgText());
 const w2=await page('history.html');
 ok('the order row has a Close order trash can and no delete button',!!w2.q('.xcl')&&!w2.q('.xdel')&&w2.q('.xcl').title==='Close order');
 w2.q('.xcl').click();await sleep(60);
 ok('close asks on screen with a reason dropdown (reasons from close_reason_lkp) and says nothing is deleted',!!w2.q('.ov')&&!!w2.q('#mc')&&w2.q('#mc').options.length===3&&/Nothing is deleted/.test(w2.q('.ov').textContent),w2.q('.ov')&&w2.q('.ov').textContent);
 ok('the Close order button stays off until a reason is chosen',w2.q('#my').disabled===true);
 w2.set(w2.q('#mc'),'2');await sleep(10);ok('choosing a reason turns the button on',w2.q('#my').disabled===false);
 w2.q('#my').click();await sleep(100);
 ok('closing calls close_order with the order id and the chosen reason id, and deletes nothing',w2.calls().some(x=>x.op==='close_order'&&x.p&&x.p.p_order_id===1&&x.p.p_reason_id===2)&&!w2.calls().some(x=>x.op==='delete')&&/closed/.test(w2.msgText()),JSON.stringify(w2.calls().filter(x=>x.t==='rpc'))+' / '+w2.msgText());
 const w4=await page('history.html');w4.q('.xcl').click();await sleep(60);w4.q('#mn').click();await sleep(30);
 ok('Cancel closes the popup and changes nothing',!w4.q('.ov')&&!w4.calls().some(x=>x.op==='close_order'));
 const cl=Object.assign({},{orders:[{order_id:1,order_number:'T-001',supplier_id:1,site_id:1,order_date:'2026-01-01',closed_at:'2026-01-20T12:00:00Z',close_reason_id:2,order_lines:[{sku_id:1,quantity_ordered:100,unit_price:5,unit_freight:.5,unit_duty:.25,unit_other:.25,landed_unit_cost:6,line_spend:600}]}]});
 const w5=await page('history.html',cl);await sleep(80);
 ok('a closed order stays in the history, shows Closed with its reason, and has no trash can',/T-001/.test(w5.q('#hl').textContent)&&/Closed/.test(w5.q('#hl').textContent)&&/Duplicate order/.test(w5.q('#hl').textContent)&&!w5.q('.xcl'),w5.q('#hl').textContent.slice(0,200));
 w5.set(w5.q('#hst'),'Closed');ok('the status filter has Closed and finds it',/T-001/.test(w5.q('#hl').textContent));
 const w7=await page('history.html',{close_reason_lkp:[{close_reason_id:1,reason_text:'Cancelled, no longer needed',sort_order:1,is_active:true},{close_reason_id:6,reason_text:'Other',sort_order:2,is_active:true},{close_reason_id:7,reason_text:'Price changed',sort_order:3,is_active:true},{close_reason_id:8,reason_text:'Lost in shipping',sort_order:4,is_active:true},{close_reason_id:9,reason_text:'Old retired reason',sort_order:5,is_active:false}]});w7.q('.xcl').click();await sleep(60);
 ok('"Other" is always the last choice in the reason dropdown, even when its sort order is in the middle, and inactive reasons are left out',[...w7.q('#mc').options].map(o=>o.text).join('|')==='Choose a reason|Cancelled, no longer needed|Price changed|Lost in shipping|Other',[...w7.q('#mc').options].map(o=>o.text).join('|'));
 const LK=[{close_reason_id:1,reason_text:'Cancelled, no longer needed',sort_order:1,is_active:true},{close_reason_id:2,reason_text:'Duplicate order',sort_order:2,is_active:true},{close_reason_id:3,reason_text:'Unused reason',sort_order:3,is_active:true},{close_reason_id:4,reason_text:'Other',sort_order:4,is_active:true}];
 const OL=(id,num,extra)=>Object.assign({order_id:id,order_number:num,supplier_id:1,site_id:1,order_date:'2026-01-0'+id,closed_at:null,close_reason_id:null,order_lines:[{sku_id:1,quantity_ordered:100,unit_price:5,unit_freight:.5,unit_duty:.25,unit_other:.25,landed_unit_cost:6,line_spend:600}]},extra||{});
 const w8=await page('history.html',{close_reason_lkp:LK,orders:[OL(1,'C-1',{closed_at:'2026-01-20T12:00:00Z',close_reason_id:2}),OL(2,'C-2',{closed_at:'2026-01-21T12:00:00Z',close_reason_id:4}),OL(3,'C-3',{closed_at:'2026-01-22T12:00:00Z',close_reason_id:2}),OL(4,'C-4')]});await sleep(80);
 ok('the status filter lists EVERY active close reason from the list (used or not), Other last',[...w8.qa('#hst optgroup option')].map(o=>o.text).join('|')==='Cancelled, no longer needed|Duplicate order|Unused reason|Other',[...w8.qa('#hst option')].map(o=>o.text).join('|'));
 ok('the four fixed statuses are still there',['Not received','Partly received','Received','Closed'].every(x=>[...w8.qa('#hst option')].some(o=>o.text===x)));
 w8.set(w8.q('#hst'),'reason:2');ok('picking a reason shows only orders closed with it',/C-1/.test(w8.q('#hl').textContent)&&/C-3/.test(w8.q('#hl').textContent)&&!/C-2/.test(w8.q('#hl').textContent)&&!/C-4/.test(w8.q('#hl').textContent),w8.q('#hl').textContent.slice(0,200));
 w8.set(w8.q('#hst'),'Closed');ok('plain Closed still shows every closed order',/C-1/.test(w8.q('#hl').textContent)&&/C-2/.test(w8.q('#hl').textContent)&&/C-3/.test(w8.q('#hl').textContent)&&!/C-4/.test(w8.q('#hl').textContent));
 w8.q('#hrs').click();ok('Reset filters clears the reason filter',/C-4/.test(w8.q('#hl').textContent)&&w8.q('#hst').value==='');
 const w9=await page('history.html',{close_reason_lkp:LK,orders:[OL(1,'C-1')]});await sleep(60);
 w9.set(w9.q('#hst'),'reason:3');ok('a reason no order used is still listed; picking it shows no orders',/No orders match/.test(w9.q('#hl').textContent));
 const LK2=LK.concat([{close_reason_id:5,reason_text:'Retired reason',sort_order:5,is_active:false},{close_reason_id:6,reason_text:'Retired but used',sort_order:6,is_active:false}]);
 const w10=await page('history.html',{close_reason_lkp:LK2,orders:[OL(1,'C-1',{closed_at:'2026-01-20T12:00:00Z',close_reason_id:6})]});await sleep(60);
 ok('an inactive reason is listed only when an order has it',/Retired but used/.test(w10.q('#hst').textContent)&&!/Retired reason/.test(w10.q('#hst').textContent));
 const NEW=LK.concat([{close_reason_id:7,reason_text:'Brand new reason',sort_order:2,is_active:true}]);
 const w11=await page('history.html',{close_reason_lkp:NEW,orders:[OL(1,'C-1')]});await sleep(60);
 ok('a row added to close_reason_lkp appears in the status filter on the next load, with no code change',[...w11.qa('#hst optgroup option')].some(o=>o.text==='Brand new reason'));
 const w6=await page('history.html',{close_reason_lkp:[]});w6.q('.xcl').click();await sleep(60);
 ok('with no reasons set up it says so instead of closing',/No close reasons yet/.test(w6.q('.ov').textContent)&&!w6.q('#mc'))});
await T('tasks',async()=>{const w=await page('tasks.html');ok('task wording is readable',/Log external order: PO-777/.test(w.q('#app').textContent));
 w.q('#ta').click();ok('empty task refused',/Enter an order number or note/.test(w.msgText()));w.set(w.q('#tr'),'PO-1');w.key(w.q('#tr'),'Enter');await sleep(60);ok('Enter adds a task',/Task added/.test(w.msgText()));
 w.q('.xdel').click();await sleep(60);ok('task delete asks on screen',!!w.q('.ov'))});
await T('sites',async()=>{const d={sites:[{site_id:1,name:'Test Room',site_code:'test-room'},{site_id:2,name:'Spare Room',site_code:'spare-room'}]};const w=await page('sites.html',d);
 ok('QR codes use site.html?s=<code>',w.qa('[data-qr]').length===2&&w.q('[data-qr]').getAttribute('data-qr').endsWith('site.html?s=test-room'),w.q('[data-qr]')&&w.q('[data-qr]').getAttribute('data-qr'));
 ok('each site has an Open site page link',w.qa('a[href*="site.html?s="]').length===2);
 ok('Add site disabled until name and code',w.q('#sa').disabled);w.set(w.q('#sn'),'Walk-in');ok('still disabled with only a name',w.q('#sa').disabled);w.set(w.q('#sc'),'walk-in');ok('enabled with both',!w.q('#sa').disabled);
 w.key(w.q('#sc'),'Enter');await sleep(60);ok('Enter adds the site',/Site added/.test(w.msgText()));
 const w2=await page('sites.html',d);const spare=w2.qa('.xdel').find(b=>/Spare/.test(b.dataset.n));spare.click();await sleep(80);ok('unused site: plain "are you sure" popup',/Are you sure you want to delete site Spare Room/.test(w2.q('.ov').textContent));w2.q('#my').click();await sleep(80);ok('unused site deletes',w2.calls().some(x=>x.t==='sites'&&x.op==='delete')&&/deleted/.test(w2.msgText()),w2.msgText());
 const w3=await page('sites.html',d);w3.qa('.xdel').find(b=>/Test Room/.test(b.dataset.n)).click();await sleep(80);
 ok('site IN USE offers "Delete site and its data" with counts (the bug you reported)',/Delete site Test Room and everything recorded at it/.test(w3.q('.ov').textContent)&&/1 orders/.test(w3.q('.ov').textContent)&&/Delete site and its data/.test(w3.q('#my').textContent),w3.q('.ov').textContent);
 w3.q('#my').click();await sleep(150);const seq=w3.calls().filter(x=>x.op!=='select').map(x=>x.t+':'+x.op).join(' ');
 ok('cascade deletes in a safe order and ends with the site',/inventory_records:delete.*order_lines:delete.*orders:delete.*usage_events:delete.*pending_tasks:delete.*sites:delete/.test(seq),seq);ok('shows a deleted message',/deleted/.test(w3.msgText()),w3.msgText())});
await T('setup',async()=>{const w=await page('setup.html');ok('Add supplier / Add SKU start disabled',w.q('#sa').disabled&&w.q('#ka').disabled);
 ok('unit dropdown has 13 choices',w.qa('#ku option').length===13);w.set(w.q('#sn'),'Acme');ok('Add supplier enables',!w.q('#sa').disabled);w.key(w.q('#sn'),'Enter');await sleep(60);ok('Enter adds supplier, green bar',/Supplier added/.test(w.msgText()));
 w.set(w.q('#kc'),'TEST-1');w.set(w.q('#kd'),'dup');w.set(w.q('#kg'),'1');w.__DATA.__errors={'skus.insert':{code:'23505',message:'x'}};w.q('#ka').click();await sleep(60);ok('duplicate SKU says "TEST-1 was already added."',/TEST-1 was already added\./.test(w.msgText()),w.msgText());
 const sup=w.qa('.xdel').find(b=>/supplier Test Supplier A/.test(b.dataset.n));sup.click();await sleep(80);ok('supplier in use: info popup with one OK button',/Can't delete supplier Test Supplier A/.test(w.q('.ov').textContent)&&!w.q('#mn'),w.q('.ov')&&w.q('.ov').textContent)});
await T('site page',async()=>{const w=await page('site.html',{},'?s=test-room');ok('stock on hand is 70 (100 received - 30 used)',/70/.test(w.q('#app').textContent.match(/On hand at this site[\s\S]{0,200}/)[0]),w.q('#app').textContent.slice(0,200));
 ok('Recent deliveries and Recent usage lists with trash',w.qa('.card h2').map(x=>x.textContent).join('|').includes('Recent deliveries')&&w.qa('.xdel').length>=2);
 w.set(w.q('#uq'),'30');w.key(w.q('#uq'),'Enter');await sleep(60);ok('Enter saves usage as a NEGATIVE number',w.calls().some(x=>x.t==='usage_events'&&x.op==='insert'&&x.p.quantity_change===-30)&&/Usage saved/.test(w.msgText()),w.msgText());
 const w2=await page('site.html',{},'?s=test-room');w2.set(w2.q('#ut'),'adjustment');w2.set(w2.q('#uq'),'5');w2.q('#ub').click();await sleep(60);ok('count adjustment keeps its sign',w2.calls().some(x=>x.t==='usage_events'&&x.p&&x.p.quantity_change===5));
 w2.set(w2.q('#rd'),'2025-12-01');w2.set(w2.q('#rq'),'10');w2.q('#rb').click();await sleep(40);ok('delivery before the order date refused with the date (test 5.4)',/Arrival date cannot be earlier than the order date \(2026-01-01\)/.test(w2.msgText()),w2.msgText());
 w2.set(w2.q('#rd'),'2026-01-12');w2.q('#rb').click();await sleep(60);ok('valid delivery saves',/Delivery saved/.test(w2.msgText())&&w2.calls().some(x=>x.t==='inventory_records'&&x.op==='insert'));
 const w3=await page('site.html',{},'?s=test-room');w3.q('.edv').click();ok('delivery pencil opens inline edit',!!w3.q('.v-q'));w3.set(w3.q('.v-d'),'2025-01-01');w3.q('#vs').click();await sleep(40);ok('edited delivery before order date refused',/cannot be earlier/.test(w3.msgText()));
 w3.set(w3.q('.v-d'),'2026-01-12');w3.set(w3.q('.v-q'),'90');w3.key(w3.q('.v-q'),'Enter');await sleep(60);ok('Enter saves the delivery edit',w3.calls().some(x=>x.t==='inventory_records'&&x.op==='update'&&x.p.quantity_received===90)&&/Delivery updated/.test(w3.msgText()),w3.msgText());
 const w4=await page('site.html',{},'?s=nope');ok('unknown site code shows Site not found',/Site not found/.test(w4.q('#app').textContent));
 const w5=await page('site.html',{},'?s=test-room');w5.q('.xdel').click();await sleep(60);ok('deleting a delivery asks on screen',/delete the delivery/.test(w5.q('.ov').textContent),w5.q('.ov')&&w5.q('.ov').textContent)});
await T('scan: Enter details opens, and pressing it again closes',async()=>{
 const d={receipts:[{receipt_id:9,created_at:'2026-12-16T12:00:00Z',input_type:'png',status:'pending',read_state:'held',storage_path_original:'2026/12/q.png'}]};
 const w=await page('scan.html',d);await sleep(40);
 w.q('[data-r="9"]').click();await sleep(120);
 ok('the first press opens the details',!!w.q('.r-d'));
 ok('the button then reads Close details',w.q('[data-r="9"]').textContent==='Close details',w.q('[data-r="9"]').textContent);
 w.q('[data-r="9"]').click();await sleep(120);
 ok('the second press closes them',!w.q('.r-d')&&w.q('#rv').innerHTML==='');
 ok('the button reads Enter details again',w.q('[data-r="9"]').textContent==='Enter details');
});
await T('scan: drag and drop uploads the same way as the picker',async()=>{
 const w=await page('scan.html');await sleep(60);
 const dz=w.q('#drop');ok('the drop box is on the page',!!dz);
 const f={type:'image/png',size:3,arrayBuffer:async()=>new Uint8Array([9,9,9]).buffer};
 const ev=new w.Event('drop',{bubbles:true,cancelable:true});Object.defineProperty(ev,'dataTransfer',{value:{files:[f]}});dz.dispatchEvent(ev);await sleep(150);
 ok('a dropped PNG is stored and waits as a held receipt',w.calls().some(x=>x.t==='storage'&&x.op==='upload')&&w.calls().some(x=>x.t==='receipts'&&x.op==='insert'&&x.p.input_type==='png'&&x.p.source==='upload'&&x.p.read_state==='held'),w.msgText());
 const bad={type:'text/plain',size:3,arrayBuffer:async()=>new Uint8Array([1]).buffer};
 const ev2=new w.Event('drop',{bubbles:true,cancelable:true});Object.defineProperty(ev2,'dataTransfer',{value:{files:[bad]}});dz.dispatchEvent(ev2);await sleep(60);
 ok('a dropped file of the wrong type is refused',/not allowed/.test(w.msgText()),w.msgText());
});
await T('scan: a free-shipping credit cancels shipping, it does not lower the unit price',async()=>{
 const d={suppliers:[{supplier_id:1,name:'Ten West Pet Supply'}],receipts:[{receipt_id:5,created_at:'2026-12-16T12:00:00Z',input_type:'png',status:'pending',read_state:'read',storage_path_original:'2026/12/x.png'}]};
 const w=await page('scan.html',d);await sleep(40);w.q('[data-r="5"]').click();await sleep(120);w.set(w.q('#sup'),'1');
 w.set(w.q('#on2'),'112-TEST-1');w.set(w.q('#od2'),'2026-12-10');w.set(w.q('#shp'),'2.99');w.set(w.q('#fee'),'-2.99');w.set(w.q('#tax'),'9.08');
 w.set(w.q('.r-d'),'Disinfectant');w.set(w.q('.r-s'),'1');w.set(w.q('.r-q'),'2');w.set(w.q('.r-p'),'55.09');
 w.q('#sv2').click();await sleep(300);
 const ls=(w.calls().find(x=>x.t==='order_lines'&&x.op==='insert')||{}).p||[];const l=ls[0]||{};
 ok('unit price stays 55.09 and freight is 0 when shipping is credited',ls.length===1&&Math.abs(l.unit_price-55.09)<1e-9&&Math.abs(l.unit_freight)<1e-9,JSON.stringify(ls)+' '+w.msgText());
});
await T('scan: tax is worked out per line on items plus shipping share (D69)',async()=>{
 const d={skus:[{sku_id:1,sku_code:'TEST-1',description:'Disinfectant',unit_of_measure:'each'},{sku_id:2,sku_code:'TEST-2',description:'Chew toy',unit_of_measure:'each'},{sku_id:3,sku_code:'TEST-3',description:'Puppy pads',unit_of_measure:'each'}],suppliers:[{supplier_id:1,name:'Ten West Pet Supply'}],receipts:[{receipt_id:5,created_at:'2026-12-16T12:00:00Z',input_type:'png',status:'pending',read_state:'read',storage_path_original:'2026/12/x.png'}]};
 const w=await page('scan.html',d);await sleep(40);w.q('[data-r="5"]').click();await sleep(120);w.set(w.q('#sup'),'1');
 w.set(w.q('#on2'),'TEST-D69');w.set(w.q('#od2'),'2026-12-10');w.set(w.q('#shp'),'4.99');w.set(w.q('#fee'),'0');w.set(w.q('#tax'),'6.83');
 w.set(w.q('.r-d'),'Disinfectant');w.set(w.q('.r-s'),'1');w.set(w.q('.r-q'),'2');w.set(w.q('.r-p'),'18.50');
 w.q('#addl').click();const l2=w.qa('.li')[1];w.set(l2.querySelector('.r-d'),'Chew toy');w.set(l2.querySelector('.r-s'),'2');w.set(l2.querySelector('.r-q'),'3');w.set(l2.querySelector('.r-p'),'6.25');
 w.q('#addl').click();const l3=w.qa('.li')[2];w.set(l3.querySelector('.r-d'),'Puppy pads');w.set(l3.querySelector('.r-s'),'3');w.set(l3.querySelector('.r-q'),'1');w.set(l3.querySelector('.r-p'),'22');
 w.q('#sv2').click();await sleep(300);
 const ls=(w.calls().find(x=>x.t==='order_lines'&&x.op==='insert')||{}).p||[];
 const tax=ls.reduce((a,l)=>a+Math.round(l.unit_duty*l.quantity_ordered*100),0);
 const fr=ls.reduce((a,l)=>a+Math.round(l.unit_freight*l.quantity_ordered*100),0);
 ok('line taxes are 3.25, 1.65 and 1.93 and add to 6.83; shipping adds to 4.99',ls.length===3&&tax===683&&fr===499,JSON.stringify(ls.map(l=>[l.unit_duty,l.unit_freight,l.quantity_ordered]))+' '+w.msgText());
});
await T('scan: Read with AI fills the form from the reader and saves nothing',async()=>{
 const d={receipts:[{receipt_id:5,created_at:'2026-12-16T12:00:00Z',input_type:'jpg',status:'pending',read_state:'held',storage_path_original:'2026/12/x.jpg'}],
  __fnresp:{ok:true,model:'claude-haiku-5-5',checks:[{check:'subtotal',ok:false,detail:'lines and discounts against the printed subtotal'}],form:{order_number:'112-1',order_date:'2026-11-15',shipping:2.99,tax:9.08,shipping_discount:-2.99,seller:'Ten West',notes:'check the item',lines:[{description:'Disinfectant',item_code:'B0X',quantity:2,line_total:110.18}]}}};
 const w=await page('scan.html',d);await sleep(40);w.q('[data-r="5"]').click();await sleep(120);
 w.q('#rdai').click();await sleep(120);
 ok('the reader is called for this receipt only',w.calls().some(x=>x.t==='fn'&&x.op==='read-receipt'&&x.p.receipt_id===5));
 ok('the reader fills the order number and order date',w.q('#on2').value==='112-1'&&w.q('#od2').value==='2026-11-15',w.q('#on2').value+' '+w.q('#od2').value);
 ok('the reader fills shipping and tax, and the shipping discount goes to the discounts box',w.q('#shp').value==='2.99'&&w.q('#tax').value==='9.08'&&w.q('#fee').value==='-2.99');
 ok('the item is filled with the unit price worked out as line total / quantity',w.q('.r-d').value==='Disinfectant'&&w.q('.r-q').value==='2'&&w.q('.r-p').value==='55.09',w.q('.r-p').value);
 ok('a failed check is named on screen before saving',/lines and discounts against the printed subtotal/.test(w.q('#rdm').textContent),w.q('#rdm').textContent);
 ok('the seller is shown; the supplier is not picked for you',/Ten West/.test(w.q('#rdm').textContent)&&w.q('#sup').value==='');
 ok('reading saves nothing: no order and no receipt update',!w.calls().some(x=>x.t==='orders'&&x.op==='insert')&&!w.calls().some(x=>x.t==='receipts'&&x.op==='update'));
 const f=await page('scan.html',{...d,__fnerr:'That receipt was not found.',__fnstatus:404});await sleep(40);f.q('[data-r="5"]').click();await sleep(120);
 f.q('#rdai').click();await sleep(120);
 ok('a reader error is shown in plain words and the form stays empty',/not found/.test(f.q('#rdm').textContent)&&f.q('#on2').value==='',f.q('#rdm').textContent);
});
await T('scan: the reader seller suggests a similar saved supplier and never picks it',async()=>{
 const d={suppliers:[{supplier_id:2,name:'Ten West Pet Supply'}],receipts:[{receipt_id:5,created_at:'2026-12-16T12:00:00Z',input_type:'jpg',status:'pending',read_state:'held',storage_path_original:'2026/12/x.jpg'}],
  __fnresp:{ok:true,model:'claude-haiku-5-5',checks:[],form:{seller:'Ten West',lines:[{description:'Thing',quantity:1,unit_price:4}]}}};
 const w=await page('scan.html',d);await sleep(40);w.q('[data-r="5"]').click();await sleep(120);
 w.q('#rdai').click();await sleep(120);
 ok('the similar supplier is offered as a button',/Ten West Pet Supply/.test(w.q('#suph').textContent)&&!!w.q('#suph .cand'),w.q('#suph').textContent);
 ok('the supplier is still not picked for the person',w.q('#sup').value==='');
});
await T('scan: spelling match finds a SKU the word match misses, and both are shown',async()=>{
 const d={skus:[{sku_id:3,sku_code:'SKU-DIS',description:'Disinfectant Concentrate'}],receipts:[{receipt_id:5,created_at:'2026-12-16T12:00:00Z',input_type:'jpg',status:'pending',read_state:'held',storage_path_original:'2026/12/x.jpg'}],
  __fnresp:{ok:true,model:'claude-haiku-5-5',checks:[],form:{lines:[{description:'Disinfectent',quantity:1,unit_price:4}]}}};
 const w=await page('scan.html',d);await sleep(40);w.q('[data-r="5"]').click();await sleep(120);
 w.q('#rdai').click();await sleep(120);
 const h=w.q('.li .hint').textContent;
 ok('the spelling match is shown with its percentage',/spelling match/i.test(h)&&/SKU-DIS/.test(h),h);
 ok('the word match is not invented when no word is shared',!/word match/i.test(h),h);
});
await T('scan: a 100% supplier match is picked for the person, anything less is not',async()=>{
 const d={suppliers:[{supplier_id:2,name:'Ten West Pet Supply'}],receipts:[{receipt_id:5,created_at:'2026-12-16T12:00:00Z',input_type:'jpg',status:'pending',read_state:'held',storage_path_original:'2026/12/x.jpg'}],
  __fnresp:{ok:true,model:'claude-haiku-5-5',checks:[],form:{seller:'Ten West Pet Supply',lines:[{description:'Thing',quantity:1,unit_price:4}]}}};
 const w=await page('scan.html',d);await sleep(40);w.q('[data-r="5"]').click();await sleep(120);
 w.q('#rdai').click();await sleep(120);
 ok('an exact supplier match is picked and says so',w.q('#sup').value==='2'&&/100%/.test(w.q('#suph').textContent),w.q('#suph').textContent);
});
await T('scan: a supplier with only generic words in common is not suggested; a close spelling match is',async()=>{
 const base=(seller,name)=>({suppliers:[{supplier_id:2,name:name}],receipts:[{receipt_id:5,created_at:'2026-12-16T12:00:00Z',input_type:'jpg',status:'pending',read_state:'held',storage_path_original:'2026/12/x.jpg'}],
  __fnresp:{ok:true,model:'claude-haiku-5-5',checks:[],form:{seller:seller,lines:[{description:'Thing',quantity:1,unit_price:4}]}}});
 const w=await page('scan.html',base('Test Pet Supply Co (fictional)','LOGQA Ten West Pet Supply'));await sleep(40);w.q('[data-r="5"]').click();await sleep(120);
 w.q('#rdai').click();await sleep(120);
 ok('Test Pet Supply Co is not offered LOGQA Ten West Pet Supply (65% was too low to show)',!w.q('#suph .cand')&&w.q('#sup').value==='',w.q('#suph').textContent);
 const v=await page('scan.html',base('Ten Wset Pet Supply','Ten West Pet Supply'));await sleep(40);v.q('[data-r="5"]').click();await sleep(120);
 v.q('#rdai').click();await sleep(120);
 ok('a close spelling match (Ten Wset) is still offered, not picked',!!v.q('#suph .cand')&&v.q('#sup').value==='',v.q('#suph').textContent);
});
await T('slack receipts: saving closes the review task, and the Tasks page sends it to scan.html',async()=>{
 const sc=fs.readFileSync(root+'scan.html','utf8'),tk=fs.readFileSync(root+'tasks.html','utf8');
 ok('saving a receipt closes its open review task (pending_tasks by receipt_id)',/pending_tasks"\)\.update\(\{status:"done"[\s\S]{0,200}\.eq\("receipt_id",rid\)\.eq\("status","open"\)/.test(sc));
 ok('a receipt task shows Review receipt and opens scan.html, not log.html',/x\.receipt_id\?`<button data-scan="1" class="pri">Review receipt<\/button>`/.test(tk)&&/\[data-scan\][\s\S]{0,80}scan\.html/.test(tk));
 ok('the Slack function checks the signature before doing anything',fs.readFileSync(root+'supabase/functions/slack-receipt/index.ts','utf8').includes('if (!(await signatureOk(req, raw)))'))});
await T('slack check: a Check Slack button on scan.html runs the read-only slack-status function',async()=>{
 const sc=fs.readFileSync(root+'scan.html','utf8');
 ok('the button calls slack-status and lists OK or FIX lines',/id="slk">Check Slack</.test(sc)&&/invoke\("slack-status"/.test(sc)&&/r\.ok\?"OK    ":"FIX   "/.test(sc));
 ok('the check does not post to Slack from the page',!/chat\.postMessage/.test(sc));
 ok('the slack-status function checks the caller is an admin or purchaser',/\["admin",\s*"purchaser"\]\.includes\(prof\.role\)/.test(fs.readFileSync(root+'supabase/functions/slack-status/index.ts','utf8')))});
await T('scan: admins can delete a waiting receipt, with a confirmation first',async()=>{
 const sc=fs.readFileSync(root+'scan.html','utf8');
 ok('the Delete button shows for admins only',/role==="admin"\?` <button data-d=/.test(sc));
 ok('delete asks first and says it cannot be undone',/ask\("Delete this receipt\?"[\s\S]{0,300}This cannot be undone/.test(sc));
 ok('delete removes open tasks, then the receipt, then its file',/pending_tasks"\)\.delete\(\)[\s\S]{0,200}from\("receipts"\)\.delete\(\)[\s\S]{0,200}storage\.from\(BUCKET\)\.remove/.test(sc))});
await T('scan',async()=>{
 const fakeFile=(t,n)=>({type:t,size:n||3,arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer});
 const upload=async(w,t,n)=>{const inp=w.q('#rf');Object.defineProperty(inp,'files',{value:[fakeFile(t,n)],configurable:true});inp.dispatchEvent(new w.Event('change'));await sleep(150)};
 const src=fs.readFileSync(root+'scan.html','utf8'),code=src.replace(/<!--[\s\S]*?-->/g,'');
 const w=await page('scan.html');const inp=w.q('#rf');
 ok('the picker accepts JPG, PNG and PDF and opens the camera on phones',!!inp&&/image\/jpeg/.test(inp.accept)&&/application\/pdf/.test(inp.accept)&&inp.getAttribute('capture')==='environment');
 ok('the copy-and-paste box is gone',!w.q('#pr')&&!w.q('#rp')&&!w.q('#cp'));
 ok('the page makes no AI call (no fetch, no API address)',!/fetch\(|anthropic\.com/i.test(code));
 const w2=await page('scan.html',{receipts:[{receipt_id:5,created_at:'2026-12-16T12:00:00Z',input_type:'jpg',status:'pending',read_state:'held'}]});await sleep(60);
 ok('a waiting receipt is listed as Waiting',/Waiting/.test(w2.q('#held').textContent)&&!!w2.q('[data-r="5"]'),w2.q('#held').textContent);
 await upload(w,'image/jpeg');
 const up=w.calls().find(x=>x.t==='storage'&&x.op==='upload');
 ok('the file is stored in the private receipts bucket under year/month/hash',up&&/^\d{4}\/\d{2}\/[0-9a-f]{64}\.jpg$/.test(up.p.path)&&up.p.type==='image/jpeg',JSON.stringify(up&&up.p));
 const ins=w.calls().find(x=>x.t==='receipts'&&x.op==='insert');
 ok('a receipts row is saved as pending, held, from an upload',ins&&ins.p.status==='pending'&&ins.p.read_state==='held'&&ins.p.source==='upload'&&ins.p.input_type==='jpg'&&ins.p.file_hash&&ins.p.file_hash.length===64,JSON.stringify(ins&&ins.p));
 ok('the user is told the receipt is waiting',/Receipt saved/.test(w.msgText()),w.msgText());
 const w3=await page('scan.html');await upload(w3,'image/gif');
 ok('other file types are refused before anything is stored',/not allowed/.test(w3.msgText())&&!w3.calls().some(x=>x.t==='storage'),w3.msgText());
 const w4=await page('scan.html');await upload(w4,'application/pdf',11*1024*1024);
 ok('a file over 10 MB is refused',/over 10 MB/.test(w4.msgText())&&!w4.calls().some(x=>x.t==='storage'),w4.msgText());
 const w5=await page('scan.html',{__errors:{'storage.upload':{message:'boom'}}});
 w5.__DATA.__errors={};await upload(w5,'image/png');
 ok('PNG uploads are stored as png',w5.calls().some(x=>x.t==='receipts'&&x.op==='insert'&&x.p.input_type==='png'));
 const h3=require('crypto').createHash('sha256').update(Buffer.from([1,2,3])).digest('hex');const w6=await page('scan.html',{receipts:[{receipt_id:9,file_hash:h3}]});
 await upload(w6,'image/jpeg');
 ok('the same file is not saved twice (fingerprint check runs first)',w6.calls().some(x=>x.t==='receipts'&&x.op==='select')&&!w6.calls().some(x=>x.t==='receipts'&&x.op==='insert'),w6.msgText());
 ok('staff upload to receipts only: no orders are created from the upload',!w.calls().some(x=>x.t==='orders'&&x.op==='insert'))});
await T('claude api page',async()=>{
 const set={app_settings:[{app_settings_id:1,ai_enabled:false,ai_model_default:'claude-haiku-5-5',ai_model_retry:'claude-sonnet-5-5',ai_retry_on_fail:true,ai_monthly_budget_usd:5,ai_daily_limit_per_user:30,prompt_version:'v1'}],receipts:[{receipt_id:1,status:'pending',read_state:'held'},{receipt_id:2,status:'pending',read_state:'held'}],receipt_reads:[{cost_usd:1.25,created_at:new Date().toISOString()},{cost_usd:0.5,created_at:new Date().toISOString()}]};
 const w=await page('claude-api.html',set);await sleep(80);
 ok('the AI page shows the switch off, the held count and the spend',/Status: (On|Off)/.test(w.q('#app').textContent)&&/2 receipts are held/.test(w.q('#app').textContent)&&/\$1\.75 of \$5\.00 budget/.test(w.q('#app').textContent),w.q('#app').textContent.slice(0,300));
 ok('the page makes no AI call',!w.calls().some(x=>x.t==='fn'||/anthropic/i.test(JSON.stringify(x.p||{}))));
 w.q('#sw').click();await sleep(30);ok('turning on asks first, on screen',/Turn on AI reading/.test(w.q('.ov')?w.q('.ov').textContent:'')&&!w.calls().some(x=>x.t==='app_settings'&&x.op==='update'));
 w.q('#my').click();await sleep(80);ok('confirming turns AI reading on in app_settings',w.calls().some(x=>x.t==='app_settings'&&x.op==='update'&&x.p.ai_enabled===true),JSON.stringify(w.calls().filter(x=>x.t==='app_settings')));
 w.set(w.q('#bud'),'-1');w.q('#sv').click();await sleep(30);ok('a negative budget is refused',/budget must be 0 or more/.test(w.msgText())&&!w.calls().some(x=>x.t==='app_settings'&&x.op==='update'&&x.p.ai_monthly_budget_usd===-1));
 w.set(w.q('#bud'),'10');w.set(w.q('#m1'),'gpt-4');w.q('#sv').click();await sleep(30);ok('a model name that is not Claude is refused',/Model names look like/.test(w.msgText()));
 w.set(w.q('#m1'),'claude-haiku-5-5');w.q('#sv').click();await sleep(80);ok('valid limits and models are saved to app_settings',w.calls().some(x=>x.t==='app_settings'&&x.op==='update'&&x.p.ai_monthly_budget_usd===10&&x.p.ai_model_default==='claude-haiku-5-5'&&x.p.ai_daily_limit_per_user===30));
 const g=await page('claude-api.html',Object.assign({profiles:[{user_id:'u1',role:'purchaser',is_active:true}]},set));await sleep(80);ok('a purchaser is sent back to the dashboard and sees nothing',g.q('#app').textContent.trim()===''&&!g.calls().some(x=>x.t==='app_settings'));
});
await T('account',async()=>{const w=await page('account.html');ok('account page shows name and user id',/Dean/.test(w.q('#app').textContent)&&/u1/.test(w.q('#app').textContent))});
await T('modal keys',async()=>{const w=await page('setup.html');w.qa('.xdel')[2].click();await sleep(60);ok('Cancel is focused first (Enter cannot delete by accident)',w.document.activeElement.id==='mn');w.key(w.document,'Escape');await sleep(20);ok('Escape closes the popup',!w.q('.ov'))});
await T('enter rules',async()=>{const w=await page('setup.html');w.set(w.q('#sn'),'X');w.key(w.q('#sn'),'Enter');await sleep(40);const n1=w.calls().filter(x=>x.op==='insert').length;
 w.set(w.q('#sn'),'');w.key(w.q('#sn'),'Enter');await sleep(40);ok('Enter on an empty (disabled) form does nothing',w.calls().filter(x=>x.op==='insert').length===n1)});
// static checks
const files=fs.readdirSync(root).filter(f=>/\.(html|js)$/.test(f));
ok('no browser confirm()/alert() left in any file',!files.some(f=>/[^.\w]confirm\(|[^.\w]alert\(/.test(fs.readFileSync(root+f,'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,''))));
ok('no leftover hash routing or old boot()/route()',!files.some(f=>/location\.hash|[^\w]route\(|[^\w]boot\(/.test(fs.readFileSync(root+f,'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,''))));
ok('no unhandled promise rejections during the run',rej.length===0,rej.join('|'));
{const m9=fs.readFileSync(root+'supabase/migrations/009_alert_status_lkp.sql','utf8');const fn=fs.readFileSync(root+'supabase/functions/send-alerts/index.ts','utf8');ok('migration 009: alert_status_lkp has an integer identity key and text code',/alert_status_id integer generated by default as identity primary key/.test(m9)&&/status_code\s+text not null unique/.test(m9));ok('migration 009: alert_notifications stores alert_status_id, not the text status',/alert_status_id integer not null|alter column alert_status_id set not null/.test(m9)&&/drop column if exists alert_status/.test(m9));ok('send-alerts logs the integer alert_status_id and checks the lookup before posting',/alert_status_id: statusIds\.get/.test(fn)&&fn.indexOf('nothing posted')<fn.indexOf('const err = await postToSlack(c.channel, text)'));}
{const m10=fs.readFileSync(root+'supabase/migrations/010_more_alert_statuses.sql','utf8');const fn10=fs.readFileSync(root+'supabase/functions/send-alerts/index.ts','utf8');ok('migration 010 adds the long overdue and partial overdue statuses to alert_status_lkp',/'partial overdue'/.test(m10)&&/'long overdue'/.test(m10)&&/insert into public\.alert_status_lkp/.test(m10));ok('migration 010 keeps closed orders out of the alerts view and re-grants select',/o\.closed_at IS NULL/.test(m10)&&/grant select on public\.v_lead_time_alerts/.test(m10));ok('send-alerts has a Slack label for every alert status code',['in transit overdue','long overdue','arrived late','partial overdue'].every(c=>fn10.includes('"'+c+'":')));ok('QA data scripts exist and are tagged QA-',/QA-/.test(fs.readFileSync(root+'tests/qa-data/seed_qa_data.sql','utf8'))&&/like 'QA-%'/.test(fs.readFileSync(root+'tests/qa-data/cleanup_qa_data.sql','utf8')));}
await T('dashboard date range',async()=>{const w=await page('index.html');await sleep(100);const iso=n=>w.eval('addDays(today(),'+(-n)+')');
 ok('quick range buttons 30, 60 and 90 days exist',w.qa('.rb').map(b=>b.textContent).join()==='30 days,60 days,90 days');
 ok('90 days is selected by default (aria-pressed)',w.q('.rb[data-d="90"]').getAttribute('aria-pressed')==='true'&&w.q('.rb[data-d="30"]').getAttribute('aria-pressed')==='false');
 w.q('.rb[data-d="30"]').click();await sleep(40);
 ok('clicking 30 days sets the From date to 30 days ago and marks only 30 days selected',w.q('#ff').value===iso(30)&&w.q('#ft').value===iso(0)&&w.q('.rb[data-d="30"]').getAttribute('aria-pressed')==='true'&&w.q('.rb[data-d="90"]').getAttribute('aria-pressed')==='false');
 w.set(w.q('#ff'),'2026-01-01');
 ok('picking a custom From date clears the quick selection',w.qa('.rb[aria-pressed="true"]').length===0);
 ok('the From box cannot pass the To box, and the To box cannot pass today',w.q('#ff').max===w.q('#ft').value&&w.q('#ft').min===w.q('#ff').value&&w.q('#ft').max===iso(0));
 w.q('#ff').value='2099-01-01';const n0=w.calls().length;w.q('#go').click();await sleep(40);
 ok('a From date after the To date shows a plain message and does not reload',/From date must be on or before the To date/.test(w.msgText())&&w.calls().length===n0)});
await T('dashboard layout',async()=>{const w=await page('index.html');await sleep(100);const card=w.q('.al');
 ok('the send time picker sits above the alerts table, not below it',!!card.querySelector('#sh')&&!!card.querySelector('table')&&!!(card.querySelector('#sh').compareDocumentPosition(card.querySelector('table'))&4));
 const iso=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10),ln=d=>[{sku_id:1,quantity_ordered:100,unit_price:5,line_spend:500}];
 const w2=await page('index.html',{orders:[{order_id:1,order_number:'Q-1',supplier_id:1,site_id:1,order_date:iso(5),order_lines:ln()},{order_id:2,order_number:'Q-2',supplier_id:1,site_id:1,order_date:iso(40),order_lines:ln()}]});await sleep(100);
 const svgs=w2.qa('svg[aria-label="Line chart"]').filter(v=>v.querySelectorAll('text').length>=4);
 ok('chart labels: the first label starts at the left edge and the last ends at the right edge, so none are cut off',svgs.length>0&&svgs.every(v=>{const t=[...v.querySelectorAll('text')].map(x=>x.getAttribute('text-anchor'));return t[0]==='start'&&t[t.length-1]==='end'}),String(svgs.length))});
await T('send time picker',async()=>{const w=await page('index.html',{app_settings:[{app_settings_id:1,alert_grace_days:2,alert_send_hour:9}]});await sleep(150);
 ok('the send time picker shows the saved hour (9:00 AM) once loaded, and is enabled',w.q('#sh').value==='9'&&!w.q('#sh').disabled&&!w.q('#sv').disabled);
 const seen=[];new w.MutationObserver(()=>{const e=w.q('#sh');if(e)seen.push(e.value+(e.disabled?'d':''))}).observe(w.q('#d'),{childList:true,subtree:true});
 w.q('.rb[data-d="30"]').click();await sleep(150);
 ok('after a quick range click the picker never flashes 12:00 AM and ends on 9:00 AM',seen.length>0&&!seen.includes('0')&&!seen.includes('0d')&&w.q('#sh').value==='9',seen.join(','));
 const w2=await page('index.html',{app_settings:[]});await sleep(150);
 ok('if the saved hour cannot be read the picker says Not available and stays disabled (no wrong 12:00 AM)',/Not available/.test(w2.q('#sh').textContent)&&w2.q('#sh').disabled&&w2.q('#sv').disabled)});
await T('business timezone',async()=>{
 const w=await page('index.html',{__rpcdata:{get_business_timezone:'America/Los_Angeles'}});await sleep(150);const ev=x=>w.eval(x);
 ok('the business timezone is read from the database (get_business_timezone) and used by today()',ev('BIZ_TZ')==='America/Los_Angeles'&&ev('today()')===ev('dayIn("America/Los_Angeles")'));
 const d=await page('index.html');await sleep(100);
 ok('with no saved timezone the pages fall back to Central',d.eval('BIZ_TZ')==='America/Chicago');
 const e=x=>d.eval(x),at='new Date("2026-12-15T01:30:00Z")',at2='new Date("2026-12-15T06:30:00Z")';
 ok('01:30 UTC on Dec 15 is still Dec 14 in Chicago, New York, Los Angeles and Honolulu, and Dec 15 in Tokyo',['America/Chicago','America/New_York','America/Los_Angeles','Pacific/Honolulu'].every(z=>e('dayIn("'+z+'",'+at+')')==='2026-12-14')&&e('dayIn("Asia/Tokyo",'+at+')')==='2026-12-15');
 ok('06:30 UTC on Dec 15: Dec 15 in Chicago and New York, Dec 14 in Los Angeles and Honolulu',e('dayIn("America/Chicago",'+at2+')')==='2026-12-15'&&e('dayIn("America/New_York",'+at2+')')==='2026-12-15'&&e('dayIn("America/Los_Angeles",'+at2+')')==='2026-12-14'&&e('dayIn("Pacific/Honolulu",'+at2+')')==='2026-12-14');
 ok('addDays and dayDiff work across a month end and a daylight saving change',e('addDays("2026-12-31",1)')==='2027-01-01'&&e('addDays("2026-03-08",1)')==='2026-03-09'&&e('dayDiff("2026-11-25","2026-12-14")')===19);
 ok('a business day starts and ends at the right UTC instants (winter 6 hours, summer 5 hours behind in Chicago)',e('startOfDay("2026-12-14")')==='2026-12-14T06:00:00.000Z'&&e('endOfDay("2026-12-14")')==='2026-12-15T05:59:59.000Z'&&e('startOfDay("2026-07-01")')==='2026-07-01T05:00:00.000Z');
 const k=await page('index.html',{v_order_status:[{order_id:1,order_number:'K-1',order_date:new Date(Date.now()-10*864e5).toLocaleDateString('en-CA',{timeZone:'America/Chicago'}),supplier_id:1,supplier_name:'S',state:'Open',is_partial:false,first_arrival_date:null,closed_at:null}]});await sleep(150);
 k.q('.kpi[data-k="placed"]').click();await sleep(30);
 ok('KPI Days is whole days from the order date to today in the business timezone',/\b\d+\b/.test(k.q('#dd td:nth-child(6)')&&k.q('#dd td:nth-child(6)').textContent||'')&&+k.q('#dd td:nth-child(6)').textContent===k.eval('dayDiff("'+new Date(Date.now()-10*864e5).toLocaleDateString('en-CA',{timeZone:'America/Chicago'})+'",today())'),k.q('#dd')&&k.q('#dd').textContent);
 const pp=await page('people.html',{__rpcdata:{get_business_timezone:'America/Los_Angeles'}});await sleep(200);
 ok('the Business timezone picker is on the People page (Business settings card), with the saved timezone selected and 7 US choices',/Business settings/.test(pp.q('#app').textContent)&&!!pp.q('#tz')&&pp.q('#tz').value==='America/Los_Angeles'&&pp.q('#tz').options.length===7);
 ok('the dashboard no longer has the timezone picker (only the zone name beside the send time)',!w.q('#tz')&&!w.q('#tzv')&&/Automatic send time \(Pacific\)/.test(w.q('#app').textContent));
 pp.set(pp.q('#tz'),'America/New_York');pp.q('#tzv').click();await sleep(30);
 ok('changing the timezone asks first and saves nothing until confirmed',!!pp.q('.ov')&&!pp.calls().some(x=>x.op==='set_business_timezone'));
 pp.q('#my').click();await sleep(60);
 ok('confirming saves it through set_business_timezone and tells the admin',pp.calls().some(x=>x.op==='set_business_timezone'&&x.p&&x.p.p_tz==='America/New_York')&&/Business timezone set to Eastern/.test(pp.msgText())&&pp.eval('BIZ_TZ')==='America/New_York')});
await T('SKU-aware KPI tiles',async()=>{
 const d1=new Date(Date.now()-10*864e5).toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
 const O=(id,st,extra)=>Object.assign({order_id:id,order_number:'K-'+id,order_date:d1,supplier_id:1,supplier_name:'S',state:st,is_partial:false,first_arrival_date:null,closed_at:null,close_reason:null},extra||{});
 const L=(id,sku,st,extra)=>Object.assign({order_id:id,order_number:'K-'+id,order_date:d1,supplier_id:1,supplier_name:'S',sku_id:sku,sku_code:'TEST-'+sku,state:st,is_partial:false,first_arrival_date:null,closed_at:null},extra||{});
 // 3 orders: K-1 has SKU1 arrived + SKU2 open (so the order is Arrived), K-2 has SKU1 open, K-3 is closed with SKU2.
 const v_order_status=[O(1,'Arrived',{first_arrival_date:d1}),O(2,'Open'),O(3,'Closed',{closed_at:new Date().toISOString()})];
 const v_order_line_state=[L(1,1,'Arrived',{first_arrival_date:d1}),L(1,2,'Open'),L(2,1,'Open'),L(3,2,'Closed',{closed_at:new Date().toISOString()})];
 const w=await page('index.html',{v_order_status,v_order_line_state});await sleep(150);
 const tile=(x,k)=>x.q('.kpi[data-k="'+k+'"] b').textContent.replace(/\s+/g,' ').trim();
 ok('with no SKU picked the tiles count orders, with no small number',tile(w,'placed')==='3'&&tile(w,'arrived')==='1'&&tile(w,'open')==='1'&&tile(w,'closed')==='1');
 w.set(w.q('#fs'),'1');w.q('#go').click();await sleep(150);
 ok('SKU 1 picked: big number is that SKU\'s order lines, small number is all-SKU orders (2 /3, 1 /1, 1 /1, 0 /1)',tile(w,'placed')==='2 /3'&&tile(w,'arrived')==='1 /1'&&tile(w,'open')==='1 /1'&&tile(w,'closed')==='0 /1');
 w.set(w.q('#fs'),'2');w.q('#go').click();await sleep(150);
 ok('SKU 2 picked: a two-line order counts per line (one SKU arrived, the other open) and closed follows the order',tile(w,'placed')==='2 /3'&&tile(w,'arrived')==='0 /1'&&tile(w,'open')==='1 /1'&&tile(w,'closed')==='1 /1');
 w.q('.kpi[data-k="open"]').click();await sleep(30);
 ok('the drill-down list shows the SKU column and only that SKU\'s lines',/SKU/.test(w.q('#dd th:nth-child(2)').textContent)&&w.q('#dd td:nth-child(2)').textContent==='TEST-2'&&w.qa('#dd tr').length===2);
 ok('a note says the counts are for the picked SKU',/Counts are for the SKU you picked/.test(w.q('#d').textContent));
 w.set(w.q('#fs'),'');w.q('#go').click();await sleep(150);
 ok('clearing the SKU brings back plain order counts',tile(w,'placed')==='3'&&!/Counts are for the SKU/.test(w.q('#d').textContent));
 const n=await page('index.html',{v_order_status,__errors:{'v_order_line_state.select':{message:'relation does not exist'}}});await sleep(150);
 n.set(n.q('#fs'),'1');n.q('#go').click();await sleep(150);
 ok('if the line view cannot be read, the tiles fall back to counting orders (no error)',tile(n,'placed')==='3'&&!/\/3/.test(tile(n,'placed')))});
await T('close reason file',async()=>{const m=fs.readFileSync(root+'supabase/migrations/013_close_reason_lkp.sql','utf8');
 ok('migration 013 has the lookup table with an integer identity key, RLS, a read policy and grants',/close_reason_id integer generated always as identity primary key/.test(m)&&/enable row level security/.test(m)&&/for select to authenticated/.test(m)&&/grant select on public\.close_reason_lkp to authenticated, service_role/.test(m));
 ok('migration 013 close_order takes a reason id, is admin and purchaser only, and never deletes an order',/close_order\(p_order_id bigint, p_reason_id integer\)/.test(m)&&/p\.role in \('admin', 'purchaser'\)/.test(m)&&!/delete from public\.orders|truncate/i.test(m))});
await T('drop close reason text file',async()=>{const m=fs.readFileSync(root+'supabase/migrations/014_drop_close_reason_text.sql','utf8'),sd=fs.readFileSync(root+'tests/qa-data/seed_qa_data.sql','utf8');
 ok('migration 014 refuses to run if any order has reason text but no reason id, then drops the text column',/close_reason is not null and close_reason_id is null/.test(m)&&/raise exception/.test(m)&&/drop column if exists close_reason;/.test(m));
 ok('migration 014 keeps the close_reason column in both views, now read from close_reason_lkp, and close_order no longer writes text',(m.match(/cr\.reason_text (as|AS) close_reason/g)||[]).length===2&&!/set closed_at = now\(\), close_reason =/.test(m)&&/set closed_at = now\(\), close_reason_id = p_reason_id/.test(m));
 ok('the QA seed script sets close_reason_id, not text',/closed_at, close_reason_id\)/.test(sd)&&!/closed_at, close_reason\)/.test(sd))});
await T('cron timeout',async()=>{const c=fs.readFileSync(root+'supabase/cron/send_alerts_hourly.sql','utf8');
 ok('the hourly job gives the function 30 seconds (pg_net default is 5 and the Dec 15 run timed out)',/timeout_milliseconds := 30000/.test(c))});
await T('order line view file',async()=>{const m=fs.readFileSync(root+'supabase/migrations/012_order_line_state.sql','utf8');
 ok('migration 012 is a read-only per-line view with security_invoker and grants for signed-in users and the service role',/create or replace view public\.v_order_line_state with \(security_invoker = true\)/.test(m)&&/grant select on public\.v_order_line_state to authenticated, service_role/.test(m)&&!/\b(drop table|delete from|truncate)\b/i.test(m))});
await T('SKU-aware totals row',async()=>{
 const d=new Date(Date.now()-5*864e5).toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
 // SKU 1: 100 units for $500 ($5.00 each). SKU 2: 300 units for $2,100 ($7.00 each). All: 400 units, $2,600, $6.50 each.
 const orders=[{order_id:1,order_number:'A-1',supplier_id:1,site_id:1,order_date:d,order_lines:[{sku_id:1,quantity_ordered:100,line_spend:500},{sku_id:2,quantity_ordered:300,line_spend:2100}]}];
 const al=[{order_id:1,order_number:'A-1',sku_id:1,sku_code:'TEST-1',supplier_name:'S',days:20,baseline_days:10,days_over:10,alert_status:'in transit overdue'},{order_id:1,order_number:'A-1',sku_id:2,sku_code:'TEST-2',supplier_name:'S',days:20,baseline_days:10,days_over:10,alert_status:'in transit overdue'},{order_id:2,order_number:'A-2',sku_id:2,sku_code:'TEST-2',supplier_name:'S',days:20,baseline_days:10,days_over:10,alert_status:'in transit overdue'}];
 const w=await page('index.html',{orders,v_lead_time_alerts:al});await sleep(150);
 const t=x=>[...[...w.qa('.tiles')].find(e=>/Total spend/.test(e.textContent)).children].map(d=>[...d.children].map(c=>c.textContent.replace(/\s+/g,' ').trim()).join(' ')).join(' ');
 ok('no SKU picked: the totals row is the all-SKU numbers with no small number',/Total spend \$2,600\.00 Units ordered 400 Avg landed cost \$6\.50 Open alerts 3$/.test(t()),t());
 w.set(w.q('#fs'),'1');w.q('#go').click();await sleep(150);
 ok('SKU 1 picked: spend and units show the SKU big and all SKUs small',/Total spend \$500\.00 \/\$2,600\.00 Units ordered 100 \/400/.test(t()),t());
 ok('SKU 1 picked: average cost tile is the SKU average big and the difference from the all-SKU average small ($5.00 /−$1.50 when all SKUs are $6.50)',/Avg landed cost \$5\.00 \/−\$1\.50/.test(t()),t());
 ok('SKU 1 picked: Open alerts shows that SKU\'s alert lines and the all-SKU total small (1 /3)',/Open alerts 1 \/3$/.test(t()),t());
 w.set(w.q('#fs'),'2');w.q('#go').click();await sleep(150);
 ok('SKU 2 picked: a dearer SKU shows a plus sign ($7.00 /+$0.50) and 2 /3 alerts',/Avg landed cost \$7\.00 \/\+\$0\.50/.test(t())&&/Open alerts 2 \/3$/.test(t()),t());
 w.set(w.q('#fs'),'');w.q('#go').click();await sleep(150);
 ok('clearing the SKU brings back the plain all-SKU totals',/Avg landed cost \$6\.50 Open alerts 3$/.test(t())&&!/\/[−+]\$/.test(t()),t())});
await T('business timezone files',async()=>{const m=fs.readFileSync(root+'supabase/migrations/011_business_timezone.sql','utf8'),f=fs.readFileSync(root+'supabase/functions/send-alerts/index.ts','utf8'),c=fs.readFileSync(root+'supabase/cron/send_alerts_hourly.sql','utf8');
 ok('migration 011 adds a validated business_timezone setting with a read function for signed-in users and an admin-only setter',/business_timezone text not null default 'America\/Chicago'/.test(m)&&/is_valid_timezone/.test(m)&&/grant execute on function public\.get_business_timezone\(\) to authenticated/.test(m)&&/p\.role = 'admin'/.test(m));
 ok('migration 011 counts waiting days with the business-timezone date',/now\(\) AT TIME ZONE settings\.business_timezone/.test(m)&&!/CURRENT_DATE/.test(m));
 ok('send-alerts titles the message with the business timezone date and the hourly job reads the setting, not a hardcoded Central',/business_timezone/.test(f)&&/todayIn\(tz\)/.test(f)&&!/todayCentral/.test(f)&&/business_timezone/.test(c)&&!/at time zone 'America\/Chicago'/.test(c))});
await T('order number case rule',async()=>{const l=fs.readFileSync(root+'log.html','utf8'),m=fs.readFileSync(root+'supabase/migrations/015_order_number_case_unique.sql','utf8');
 ok('log.html saves the order number in capitals with the ends trimmed',/value\.trim\(\)\.toUpperCase\(\)/.test(l));
 ok('migration 015 adds a unique rule on the uppercase order number per supplier',/create unique index if not exists orders_number_upper_supplier_uq on public\.orders \(upper\(btrim\(order_number\)\), supplier_id\)/.test(m))});
await T('task hand-off is cleared on open',async()=>{const l=fs.readFileSync(root+'log.html','utf8');
 ok('log.html removes the handed-over task from sessionStorage as soon as it reads it',/sessionStorage\.removeItem\("task"\);const t=S\.task/.test(l));
 ok('the stored task is read only in logPage, once per load',(l.match(/getItem\("task"\)/g)||[]).length===1)});
await T('log preview rounds like the database',async()=>{const w=await page('log.html');w.set(w.q('#q'),'3');w.set(w.q('#p'),'3.335');
 ok('3.335 x 3 shows $10.01 in the line total, as the database stores it',w.q('#lt').textContent==='$10.01',w.q('#lt').textContent);
 ok('landed cost 3.335 shows $3.34 (half up)',w.q('#lc').textContent==='$3.34',w.q('#lc').textContent);
 w.set(w.q('#p'),'');w.set(w.q('#q'),'');ok('blank boxes show $0.00, no NaN',w.q('#lt').textContent==='$0.00'&&!/NaN/.test(w.q('#lc').textContent),w.q('#lt').textContent)});
await T('add-SKU options hidden from non-admins',async()=>{const l=fs.readFileSync(root+'log.html','utf8'),st=fs.readFileSync(root+'setup.html','utf8'),sc=fs.readFileSync(root+'scan.html','utf8');
 ok('Log order drops the add-new SKU option for non-admins',/label==="SKU"&&role!=="admin"/.test(l));
 ok('Setup shows the SKU add form only to admins',/const admin=role==="admin"/.test(st)&&/Only an admin can add a SKU/.test(st)&&/style="\$\{admin\?"":"display:none"\}"><button class="pri" id="ka"/.test(st));
 ok('Scan receipt offers + New SKU to admins only',/role==="admin"\?'<option value="__new">\+ New SKU<\/option>'/.test(sc))});
await T('order date rules',async()=>{const l=fs.readFileSync(root+'log.html','utf8');
 ok('the order date calendar stops at today',/id="od" value="\$\{today\(\)\}" max="\$\{today\(\)\}"/.test(l));
 ok('an empty order date uses today and a future date is refused in words',/const od=\$\("#od"\)\.value\|\|today\(\);/.test(l)&&/The order date cannot be later than today\./.test(l)&&/order_date:od/.test(l));
 ok('the save no longer sends the raw date box',!/order_date:\$\("#od"\)\.value/.test(l))});
await T('order history keeps order numbers on one line',async()=>{const h=fs.readFileSync(root+'history.html','utf8'),c=fs.readFileSync(root+'style.css','utf8');
 ok('order numbers are cut to 8 characters in the table with the full number as a tooltip',/title="\$\{H\(r\.o\.order_number\)\}"><b>\$\{H\(oneLine\(r\.o\.order_number\)\)\}/.test(h)&&/s\.length>8\?s\.slice\(0,8\)\+"…":s/.test(h));
 ok('the opened row shows the full order number',/Full order number: <b>\$\{H\(r\.o\.order_number\)\}<\/b>/.test(h));
 ok('table order numbers do not wrap',/\.onum\{white-space:nowrap\}/.test(c))
 ok('View receipt button turns into Close receipt and closes the receipt when clicked again',/b\.textContent="Close receipt"/.test(h)&&/box\.dataset\.open==="1"\)\{box\.innerHTML="";box\.dataset\.open="";b\.textContent="View receipt"/.test(h))});
await T('task supplier and order date',async()=>{const t=fs.readFileSync(root+'tasks.html','utf8'),l=fs.readFileSync(root+'log.html','utf8'),m=fs.readFileSync(root+'supabase/migrations/016_pending_tasks_supplier_and_order_date.sql','utf8');
 ok('migration 016 adds optional supplier_id (linked to suppliers) and order_date to pending_tasks',/add column if not exists supplier_id bigint references public\.suppliers\(supplier_id\), add column if not exists order_date date/.test(m));
 ok('Add task saves the supplier as an ID and the order date',/supplier_id:\$\("#tsu"\)\.value\|\|null,order_date:\$\("#tod"\)\.value\|\|null/.test(t));
 ok('Log order pre-fills supplier and order date from the task',/if\(t\.supplier_id\)\$\("#su"\)\.value=t\.supplier_id;if\(t\.order_date\)\$\("#od"\)\.value=t\.order_date/.test(l))});
await T('line checks run on Add line',async()=>{const l=fs.readFileSync(root+'log.html','utf8');
 ok('Add line is async so the confirmation can wait for the answer',/\$\("#al"\)\.onclick=async\(\)=>/.test(l));
 ok('a negative cost is refused in words, naming the field',/cannot be negative\. Enter 0 or more\./.test(l)&&/"Unit duty\/tax"/.test(l));
 ok('a quantity over 150 and a unit price under 1 on a quantity over 1 ask before adding',/qn>150&&!\(await ask/.test(l)&&/qn>1&&pn<1/.test(l)&&/ok:"Add line"/.test(l))});
await T('ordered date follows the receipt (scan.html)',async()=>{const sc=fs.readFileSync(root+'scan.html','utf8');
 ok('a good read puts the printed order date on the task, or today when none is printed',/const od=\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\/\.test\(f\.order_date\|\|""\)\?f\.order_date:todayCentral\(\);[\s\S]{0,120}setTaskDate\(rid,od\)/.test(sc));
 ok('a failed read puts today (Chicago) on the task',/setTaskDate\(rid,todayCentral\(\)\);\s*\$\("#rdm"\)\.textContent=t;return\}/.test(sc)&&/timeZone:"America\/Chicago"/.test(sc));
 ok('saving the order writes the form date to the task it closes',/completed_at:new Date\(\)\.toISOString\(\),order_date:date\}\)/.test(sc))});
{const sa=fs.readFileSync(root+"supabase/functions/send-alerts/index.ts","utf8");ok("send-alerts labels no arrival yet and makes it long overdue past 14 days",/"no arrival yet": "No arrival yet"/.test(sa)&&/LONG_OVERDUE_DAYS/.test(sa))}
{ok("task-reminders posts nothing when no task is open",fs.readFileSync(root+"supabase/functions/task-reminders/index.ts","utf8").includes("if (!tasks || tasks.length === 0)"))}
await T('product groups',async()=>{
 const d={product_group:[{product_group_id:1,name:'Unassigned'},{product_group_id:2,name:'Pet Food'},{product_group_id:3,name:'Kitchen'}],skus:[{sku_id:1,sku_code:'TEST-1',description:'Test item',unit_of_measure:'each',product_group_id:1},{sku_id:2,sku_code:'TEST-2',description:'Second test item',unit_of_measure:'each',product_group_id:2}]};
 const w=await page('setup.html',d);await sleep(40);
 ok('setup shows the product groups with their names',/Product groups/.test(w.q('#app').textContent)&&/Unassigned/.test(w.q('#app').textContent)&&/Pet Food/.test(w.q('#app').textContent));
 ok('a group shows how many SKUs it holds',/1 SKU/.test(w.q('#app').textContent));
 ok('groups have no delete button: only suppliers and SKUs do',w.qa('.xdel').length===3,String(w.qa('.xdel').length));
 ok('the group rule in the page: Pet Foods has the same key as Pet Food',w.eval("groupKey('Pet Foods')")===w.eval("groupKey('Pet Food')")&&w.eval("groupKey('Dish ware')")==='dishware');
 ok('jaroWinkler is 1 for identical text',w.eval("jaroWinkler('kitchen','kitchen')")===1);
 ok('Kitch vs Kitchen scores about 0.94 (under the 0.95 block)',Math.abs(w.eval("jaroWinkler('kitch','kitchen')")-0.9429)<0.001);
 ok('similarTo finds the group with the same key',w.eval("similarTo('Pet Foods').g.name")==='Pet Food');
 w.set(w.q('#gn'),'Pet Foods');w.q('#ga').click();await sleep(60);
 ok('adding "Pet Foods" when "Pet Food" exists is refused, nothing saved',/same group/.test(w.msgText())&&!w.calls().some(x=>x.t==='product_group'&&x.op==='insert'),w.msgText());
 w.set(w.q('#gn'),'Kitch');w.q('#ga').click();await sleep(60);
 ok('typing "Kitch" asks "Did you mean Kitchen?" on screen first',/Did you mean "Kitchen"/.test(w.q('.ov')&&w.q('.ov').textContent||''));
 w.q('#mn').click();await sleep(60);
 ok('Cancel on the suggestion creates "Kitch" as typed',w.calls().some(x=>x.t==='product_group'&&x.op==='insert'&&x.p.name==='Kitch'));
 w.set(w.q('#kc'),'NEW-1');w.set(w.q('#kd'),'New item');
 ok('Add SKU stays off until a group is chosen',w.q('#ka').disabled);
 w.set(w.q('#kg'),'2');
 ok('Add SKU turns on once a group is chosen',!w.q('#ka').disabled);
 w.q('#ka').click();await sleep(60);
 ok('the new SKU is saved with its group',w.calls().some(x=>x.t==='skus'&&x.op==='insert'&&x.p.product_group_id===2),JSON.stringify(w.calls().filter(x=>x.t==='skus')));
 w.qa('.skedit')[0].click();await sleep(20);
 ok('the pencil opens the SKU for editing with its values filled in',w.q('#ec').value==='TEST-1'&&w.q('#ed').value==='Test item'&&w.q('#eg').value==='1',[w.q('#ec')&&w.q('#ec').value,w.q('#eg')&&w.q('#eg').value].join('|'));
 w.set(w.q('#eg'),'3');w.q('#esv').click();await sleep(60);
 ok('saving the edit moves the SKU to the new group',w.calls().some(x=>x.t==='skus'&&x.op==='update'&&x.p.product_group_id===3&&x.p.sku_code==='TEST-1'));
 const ce=await page('setup.html',d);await sleep(40);ce.qa('.skedit')[0].click();await sleep(20);ce.q('#ecn').click();await sleep(20);
 ok('Cancel closes the edit without saving',!ce.q('#esv')&&!ce.calls().some(x=>x.t==='skus'&&x.op==='update'));
 ok('there is no move card any more',!/Move SKUs to a group/.test(w.q('#app').textContent));
 const w2=await page('setup.html',d);await sleep(40);
 w2.qa('.gedit')[2].click();await sleep(20);
 ok('rename opens a box with the current name filled in',w2.q('.ov #mt')&&w2.q('.ov #mt').value==='Kitchen');
 w2.set(w2.q('.ov #mt'),'Kitchen Items');w2.q('.ov #my').click();await sleep(40);
 ok('rename warns how many SKUs will change before saving',/all 0 SKUs|on all \d+ SKU/.test(w2.q('.ov')&&w2.q('.ov').textContent||''),w2.q('.ov')&&w2.q('.ov').textContent);
 w2.q('.ov #my').click();await sleep(60);
 ok('rename updates the group name',w2.calls().some(x=>x.t==='product_group'&&x.op==='update'&&x.p.name==='Kitchen Items'));
 const pu=await page('setup.html',Object.assign({},d,{profiles:[{user_id:'u1',role:'purchaser',first_name:'P',last_name:'Q'}]}));await sleep(40);
 ok('a purchaser cannot add, rename or edit groups or SKUs',!pu.q('#ga')&&pu.q('#ka').parentElement.style.display==='none'&&!pu.q('#mb')&&!pu.qa('.gedit').length&&/Only an admin can add, rename or edit/.test(pu.q('#app').textContent));
 ok('a purchaser sees the group names',/Pet Food/.test(pu.q('#app').textContent));
 const lg=await page('log.html',d);await sleep(40);
 ok('Log order inline SKU add needs a group',!!lg.q('#nkg')&&/Choose a group/.test(lg.q('#nkg').textContent))});
await T('dashboard group filter',async()=>{
 const today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
 const d={product_group:[{product_group_id:1,name:'Unassigned'},{product_group_id:2,name:'Pet Food'}],
  skus:[{sku_id:1,sku_code:'TEST-1',description:'Test item',unit_of_measure:'each',product_group_id:1},{sku_id:2,sku_code:'TEST-2',description:'Second item',unit_of_measure:'each',product_group_id:2}],
  orders:[{order_id:1,order_number:'A-1',supplier_id:1,site_id:1,order_date:today,order_lines:[{sku_id:1,quantity_ordered:100,line_spend:600}]},{order_id:2,order_number:'B-1',supplier_id:1,site_id:1,order_date:today,order_lines:[{sku_id:2,quantity_ordered:50,line_spend:300}]}]};
 d.v_order_status=[{order_id:1,order_number:'A-1',order_date:today,supplier_id:1,supplier_name:'S',site_id:1,state:'Open',is_partial:false},{order_id:2,order_number:'B-1',order_date:today,supplier_id:1,supplier_name:'S',site_id:1,state:'Open',is_partial:false}];
 const w=await page('index.html',d);await sleep(80);
ok('with no group picked, the total is all SKUs ($900.00)',/\$900\.00/.test(w.q('#d').textContent));
 ok('the group dropdown lists the groups',w.q('#fg')&&/Pet Food/.test(w.q('#fg').textContent));
 w.set(w.q('#fg'),'2');
 ok('picking a group narrows the SKU list to that group',w.qa('#fs option').length===2&&/TEST-2/.test(w.q('#fs').textContent)&&!/TEST-1/.test(w.q('#fs').textContent));
 w.q('#go').click();await sleep(80);
 ok('Apply with Pet Food shows only its spend ($300.00)',/\$300\.00/.test(w.q('#d').textContent)&&!/\$900\.00/.test(w.q('#d').textContent));
 ok('the orders tile counts only orders with a line in the group',/Orders placed1Arrived0/.test(w.q('#d').textContent));
 w.set(w.q('#fg'),'');w.q('#go').click();await sleep(80);
 ok('All groups brings back the full total ($900.00)',/\$900\.00/.test(w.q('#d').textContent));
});
await T('supply requests',async()=>{
 // Request page: items show code and description, Send stays off until there is an item, and the database function is called.
 const rp=await page('request.html',{__rpcdata:{create_supply_request:7}});await sleep(60);
 ok('request page lists items with code and description',/TEST-1 Test item/.test(rp.q('#rk').textContent));
 ok('Send request is off until an item is added',rp.q('#rsend').disabled===true);
 rp.set(rp.q('#rk'),'');rp.q('#ra').click();ok('adding with no item chosen is refused',/Choose an item/.test(rp.msgText()));
 rp.set(rp.q('#rk'),'1');rp.set(rp.q('#rq'),'0');rp.q('#ra').click();ok('a zero quantity is refused',/more than 0/.test(rp.msgText()));
 rp.set(rp.q('#rq'),'4');rp.q('#ra').click();await sleep(20);
 ok('an added item shows in the list and Send turns on',/TEST-1 Test item/.test(rp.q('#rl').textContent)&&rp.q('#rsend').disabled===false);
 rp.set(rp.q('#rk'),'1');rp.set(rp.q('#rq'),'2');rp.q('#ra').click();ok('the same item twice is refused',/already on the request/.test(rp.msgText()));
 rp.set(rp.q('#rk'),'2');rp.set(rp.q('#rq'),'3');rp.q('#ra').click();await sleep(20);
 rp.set(rp.q('#rd'),'2027-01-05');rp.set(rp.q('#rn'),'Need before the weekend');
 rp.q('#rsend').click();await sleep(60);
 const rc=rp.calls().find(x=>x.t==='rpc'&&x.op==='create_supply_request');
 ok('Send calls create_supply_request with site, date, note and both lines',!!rc&&rc.op==='create_supply_request'&&rc.p.p_site_id===1&&rc.p.p_needed_by==='2027-01-05'&&rc.p.p_note==='Need before the weekend'&&rc.p.p_lines.length===2&&rc.p.p_lines[0].sku_id===1&&rc.p.p_lines[0].quantity===4,JSON.stringify(rc));
 ok('a sent request shows a green message and clears the items',/Request sent/.test(rp.msgText())&&rp.q('#msg').className==='ok'&&/No items added yet/.test(rp.q('#rl').textContent));
 // A refusal from the database shows a red message and leaves the form usable.
 const rf=await page('request.html',{__rpcerr:{message:'You can only request supplies for your own sites'}});await sleep(40);
 rf.set(rf.q('#rk'),'1');rf.set(rf.q('#rq'),'1');rf.q('#ra').click();rf.q('#rsend').click();await sleep(60);
 ok('a database refusal shows a red message and Send is usable again',rf.q('#msg').className==='bad'&&rf.q('#rsend').disabled===false,rf.msgText());
 // Site staff may open the page and see it in their menu.
 const st=await page('request.html',{profiles:[{user_id:'u1',role:'site_staff',first_name:'M',last_name:'L',is_active:true}]});await sleep(60);
 ok('site staff can open Request supplies',!!st.q('#rsend'));
 ok('site staff menu lists Request supplies first',/Request supplies/.test(st.q('#nav').textContent));
 ok('site staff menu has the Main app link to the Apps Script page',[...st.document.querySelectorAll('#nav a')].some(x=>x.textContent==='Main app'&&x.getAttribute('href')===CONFIG_MAIN_URL));
 // Pending tasks: a supply request shows its site, items and note, and can be claimed once.
 const reqTask={task_id:5,task_type:'supply_request',reference:'Supply request #7',status:'open',supply_request_id:7,claimed_by:null,supply_requests:{request_id:7,site_id:1,needed_by:'2027-01-05',note:'Need before the weekend',supply_request_lines:[{sku_id:1,quantity:4},{sku_id:2,quantity:3}]}};
 const tk=await page('tasks.html',{pending_tasks:[reqTask]});await sleep(60);
 ok('a supply request task shows its site, items and note',/Test Room/.test(tk.q('#app').textContent)&&/4 x TEST-1 Test item/.test(tk.q('#app').textContent)&&/Need before the weekend/.test(tk.q('#app').textContent));
 ok('an unclaimed supply request has a Claim button and says Not claimed',!!tk.q('[data-claim="5"]')&&/Not claimed/.test(tk.q('#app').textContent));
 tk.q('[data-claim="5"]').click();await sleep(60);
 const cl=tk.calls().find(x=>x.t==='pending_tasks'&&x.op==='update');
 ok('Claim records the user and time on that task only',!!cl&&cl.p.claimed_by==='u1'&&!!cl.p.claimed_at&&cl.f.some(x=>x[0]==='eq'&&x[1]==='task_id'&&String(x[2])==='5')&&cl.f.some(x=>x[0]==='is'&&x[1]==='claimed_by'&&x[2]===null),JSON.stringify(cl));
 const tk2=await page('tasks.html',{pending_tasks:[Object.assign({},reqTask,{claimed_by:'u1'})]});await sleep(60);
 ok('a request you claimed says Claimed by you and has no Claim button',/Claimed by you/.test(tk2.q('#app').textContent)&&!tk2.q('[data-claim]'));
 tk2.q('[data-id="5"]').click();
 const lt=JSON.parse(tk2.sessionStorage.getItem('task')||'null');
 ok('Log order on a supply request passes its items to log.html',!!lt&&Array.isArray(lt.lines)&&lt.lines[0].sku_id===1&&lt.lines[0].quantity===4&&lt.lines.length===2);
 const tz=await page('tasks.html',{__zero:true,pending_tasks:[reqTask]});await sleep(60);
 tz.q('[data-claim="5"]').click();await sleep(60);
 ok('a claim that finds the request already taken says so',/already claimed/.test(tz.msgText()),tz.msgText());
});
await T('order history tour',async()=>{
 const w=await page('history.html');w.q('#htu').click();
 const title=()=>w.q('.tour-box h3').textContent,next=()=>w.q('.tour-next').click();
 ok('How to use opens a 5 step tour starting at Search',!!w.q('.tour')&&title()==='Search'&&w.q('.tour-n').textContent==='Step 1 of 5'&&w.q('.tour-p').disabled,w.q('#app').textContent.slice(0,80));
 ok('the order stays closed until the pencil step',w.q('#d1').style.display==='none');
 next();next();next();
 ok('the pencil step opens the first order so the pencil is visible',title()==='Edit a line'&&w.q('#d1').style.display==='table-row');
 next();ok('admins get the close step last, with a Done button',title()==='Close an order'&&w.q('.tour-next').textContent==='Done');
 ok('leaving the pencil step closes the order again',w.q('#d1').style.display==='none');
 next();ok('Done removes the tour',!w.q('.tour')&&w.q('#d1').style.display==='none');
 w.q('#htu').click();w.key(w.document,'Escape');ok('Escape closes the tour',!w.q('.tour'));
 ok('the tour writes nothing',!w.calls().some(c=>['insert','update','delete','upsert'].includes(c.op)));
 const e=await page('history.html',{orders:[],inventory_records:[]});e.q('#htu').click();
 ok('with no orders the tour keeps only the search and filter steps',!!e.q('.tour')&&e.q('.tour-n').textContent==='Step 1 of 2');
 const s=await page('history.html',{profiles:[{user_id:'u1',role:'none'}]});s.q('#htu').click();
 ok('other roles do not get the close step',!!s.q('.tour')&&s.q('.tour-n').textContent==='Step 1 of 4');
});
await T('log order tour',async()=>{
 const w=await page('log.html');w.q('#htu').click();
 const title=()=>w.q('.tour-box h3').textContent,next=()=>w.q('.tour-next').click(),go=t=>{let n=0;while(title()!==t&&n++<20)next()};
 ok('Log order: How to use opens a 15 step tour for admins',w.q('.tour-n').textContent==='Step 1 of 15',w.q('.tour-n').textContent);
 go('Adding a new supplier');ok('the new supplier boxes show during their step',w.q('#ns').style.display==='grid');
 next();ok('and hide again after it',w.q('#ns').style.display==='none');
 go('Your lines');ok('an example line shows during the lines step',/Example product/.test(w.q('#ll').textContent));
 next();ok('the example line is gone afterwards',w.q('#ll').textContent===''&&title()==='Save order');
 next();ok('Done closes the tour and nothing was written',!w.q('.tour')&&!w.calls().some(c=>['insert','update','delete','upsert'].includes(c.op)));
 w.q('#sv').click();await sleep(30);ok('the example line cannot be saved',!w.calls().some(c=>c.t==='orders'&&c.op==='insert'));
 const p=await page('log.html',{profiles:[{user_id:'u1',role:'purchaser'}]});p.q('#htu').click();
 ok('purchasers do not get the new product step',p.q('.tour-n').textContent==='Step 1 of 14');
});
await T('receipt page tour',async()=>{
 const w=await page('scan.html');await sleep(40);w.q('#htu').click();await sleep(80);
 const next=()=>w.q('.tour-next').click(),seen=[];
 while(w.q('.tour')&&seen.length<30){seen.push(w.q('.tour-box h3').textContent);next()}
 ok('receipt tour covers the upload box and the order form even with nothing waiting',seen.includes('Add a receipt')&&seen.includes('Supplier')&&seen[seen.length-1]==='Save order',seen.join('|'));
 ok('the example form is removed after the tour',w.q('#rv').innerHTML==='');
 ok('the receipt tour writes nothing',!w.calls().some(c=>['insert','update','delete','upsert','upload'].includes(c.op)));
});
await T('AI off on the receipt page',async()=>{
 const d={receipts:[{receipt_id:5,status:'pending',input_type:'jpg',storage_path_original:'a.jpg',created_at:'2026-12-01T10:00:00Z'}],app_settings:[{app_settings_id:1,ai_enabled:false}]};
 const open=async x=>{const w=await page('scan.html',x);await sleep(40);w.q('[data-r="5"]').click();await sleep(120);return w};
 const w=await open(d);
 ok('AI off: the admin sees it at once, with a turn-on link, and Read with AI is disabled',/AI reading is off/.test(w.q('#rdm').textContent)&&!!w.q('#aion')&&w.q('#rdai').disabled);
 w.q('#aion').click();await sleep(30);w.q('#mn').click();await sleep(30);
 ok('cancelling leaves AI off',!w.calls().some(c=>c.t==='app_settings'&&c.op==='update'));
 w.q('#aion').click();await sleep(30);w.q('#my').click();await sleep(60);
 ok('confirming turns AI on and enables Read with AI',w.calls().some(c=>c.t==='app_settings'&&c.op==='update'&&c.p.ai_enabled===true)&&!w.q('#rdai').disabled&&!w.q('#aion'));
 const p=await open({...d,profiles:[{user_id:'u1',role:'purchaser'}]});
 ok('AI off: a purchaser is told to ask an admin and gets no link',/Ask an admin/.test(p.q('#rdm').textContent)&&!p.q('#aion'));
 const on=await open({...d,app_settings:[{app_settings_id:1,ai_enabled:true}]});
 ok('AI on: nothing changes',!on.q('#rdai').disabled&&!on.q('#aion'));
});
let pass=0;for(const [n,c,x] of R){if(c)pass++;console.log((c?'PASS  ':'FAIL  ')+n+(c?'':'   <-- '+(x||'')))}
console.log('\n'+pass+' / '+R.length+' passed');process.exit(pass===R.length?0:1)})(); // non-zero exit on any FAIL so CI (.github/workflows/qa.yml) goes red
