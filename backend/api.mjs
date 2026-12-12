import { auth } from './auth.mjs';
import { payment } from './payment.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
// Shipsite starter first-party events sink (measurement contract,
// .shipsite/plan/owner-accounts.md "Analytics"): POST /api/_site/events takes
// the funnel events the browser reports (page_view, tool_start, result,
// export, task_error, paywall_shown, cta_click, first_paid_use), validates them
// and stores them in the shipsite_events table on the site's D1 binding, with
// evt_ ids, the Worker's own occurred_at, and props bounded to short scalars.
// Rows older than 90 days are pruned on write. Nothing here logs or persists
// secrets: the only identifier stored alongside an event is the anonymous
// rate-limit key (a hash), and sid is stored only as the page sent it — this
// site measures in "aggregate" mode and never sends one.
const EVENTS=new Set(['page_view','tool_start','result','task_start','task_complete','export','task_error','tool_job','paywall_shown','upgrade_clicked','cta_click','first_paid_use','checkout','checkout_click','price_view']);
// Only the Worker's own payment code writes these four, with evs_ ids (the
// webhook and the checkout route): a payment the page reported is no payment,
// so the endpoint refuses them with a 400 and stores nothing.
const RESERVED=new Set(['purchase','refund','checkout_started','checkout_completed','checkout_redirected','checkout_sign_in_required','checkout_failed']);
const EVENT_NAME=/^[a-z][a-z0-9_]{1,39}$/;
const PROP_KEY=/^[A-Za-z][A-Za-z0-9_]{0,39}$/;
const EVENTS_RATE_LIMIT=240;
// Lazy bootstrap for every route that writes D1, once per isolate: idempotent
// DDL copied verbatim from migrations/ (0001_storage.sql + 0002_events.sql),
// so a fresh scratch database (QA's tool smoke) never 500s on a missing
// table (run_0aa2eb03-bb1).
let storePromise=null,lastPrune=0;
function ensureStore(env){
  storePromise??=env.DB.batch([
    // accounts carries the profile columns the Google callback writes and
    // identity reads (0004_accounts_profile.sql added them to the databases
    // created from 0001, which had only id/google_sub/created_at).
    env.DB.prepare('CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, google_sub TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL, email TEXT, name TEXT)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS shipsite_sessions (id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, user_sub TEXT NOT NULL, user_email TEXT NOT NULL, expires_at TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime(\'now\')))'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_shipsitesessions_sub ON shipsite_sessions(user_sub)'),
    // The single-use record of a Google authorization code (migrations/0004_auth_code_uses.sql):
    // the callback claims a code here so a replayed callback cannot mint a second session.
    env.DB.prepare('CREATE TABLE IF NOT EXISTS auth_code_uses (code_hash TEXT PRIMARY KEY, used_at INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS payment_events (event_id TEXT PRIMARY KEY, event_type TEXT NOT NULL, applied_at TEXT NOT NULL DEFAULT (datetime(\'now\')))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS login_intents (state_hash TEXT PRIMARY KEY, browser_hash TEXT NOT NULL, nonce TEXT NOT NULL, next TEXT NOT NULL, expires_at INTEGER NOT NULL)'),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), kind TEXT NOT NULL CHECK(kind IN ('session','buyer')), expires_at INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('checkout','event')), account_id TEXT REFERENCES accounts(id), tier TEXT, status TEXT NOT NULL, provider_session TEXT UNIQUE, provider_customer TEXT, provider_subscription TEXT, provider_event TEXT UNIQUE, created_at INTEGER NOT NULL, expires_at INTEGER)"),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS plans (account_id TEXT PRIMARY KEY REFERENCES accounts(id), tier TEXT NOT NULL, provider_customer TEXT NOT NULL UNIQUE, provider_subscription TEXT NOT NULL UNIQUE, status TEXT NOT NULL, anchor_at INTEGER NOT NULL, paid_until INTEGER NOT NULL, cancel_at_end INTEGER NOT NULL, version INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS report_claims (account_id TEXT NOT NULL REFERENCES accounts(id), request_id TEXT NOT NULL, window_start INTEGER NOT NULL, window_end INTEGER NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(account_id,request_id))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS shipsite_contact_messages (id TEXT PRIMARY KEY, request_id TEXT UNIQUE, email TEXT NOT NULL, message TEXT NOT NULL, created_at INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS rate_windows (scope TEXT NOT NULL, key_hash TEXT NOT NULL, window_start INTEGER NOT NULL, hits INTEGER NOT NULL, expires_at INTEGER NOT NULL, PRIMARY KEY(scope,key_hash,window_start))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT, props TEXT, occurred_at TEXT NOT NULL, sid TEXT)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at ON shipsite_events (occurred_at)')
  ]).then(()=>repairContactTable(env)).then(()=>true,(error)=>{storePromise=null;throw error});
  return storePromise;
}

// An older runtime created shipsite_contact_messages with (path, payload)
// instead of (email, message). CREATE TABLE IF NOT EXISTS cannot change an
// existing shape, so on a database made back then every contact insert
// answered D1 error 1101 and the form's status line said the message was not
// stored. Rebuild the table in the current shape once per isolate, keeping
// whatever the old rows still say (their payload was JSON with email/message).
async function repairContactTable(env){
  const info=await env.DB.prepare('PRAGMA table_info(shipsite_contact_messages)').all();
  const cols=(info.results||[]).map(r=>r.name);
  if(cols.includes('email')&&cols.includes('message'))return;
  await env.DB.prepare('DROP TABLE IF EXISTS shipsite_contact_messages_legacy').run();
  await env.DB.prepare('ALTER TABLE shipsite_contact_messages RENAME TO shipsite_contact_messages_legacy').run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS shipsite_contact_messages (id TEXT PRIMARY KEY, request_id TEXT UNIQUE, email TEXT NOT NULL, message TEXT NOT NULL, created_at INTEGER NOT NULL)').run();
  try{
    const old=await env.DB.prepare('SELECT * FROM shipsite_contact_messages_legacy').all();
    for(const row of old.results||[]){
      let payload={};try{payload=JSON.parse(row.payload||'{}')||{}}catch{}
      const email=String(payload.email||'').trim().slice(0,254);
      const message=String(payload.message||'').trim().slice(0,4000);
      if(!email||!message)continue;
      await env.DB.prepare('INSERT OR IGNORE INTO shipsite_contact_messages(id,request_id,email,message,created_at) VALUES(?,?,?,?,?)').bind(row.id||crypto.randomUUID(),row.request_id||crypto.randomUUID(),email,message,Number(row.created_at)||Date.now()).run();
    }
  }catch{}
  await env.DB.prepare('DROP TABLE IF EXISTS shipsite_contact_messages_legacy').run();
}
const ipKey=async(request)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(request.headers.get('CF-Connecting-IP')||'local'))),x=>x.toString(16).padStart(2,'0')).join('');
export async function api(request,env){
 const u=new URL(request.url),p=u.pathname,method=request.method;
 if(p==='/api/auth/config' && method==='GET')return json({sign_in_ready:Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)});
 // Same envelope as backend/auth.mjs's own /api/auth/me answer ({signedIn}, user when
 // signed in): the header and every checkout control read one shape, so a cookie-less
 // visitor is never mistaken for an unknown state and the Buy control stays actionable.
 if(p==='/api/auth/me' && method==='GET' && !request.headers.get('cookie'))return json({signedIn:false,signed_in:false,account_id:null});
 if(p.startsWith('/api/pay/')){await ensureStore(env);return payment(request,env);}
 // Read-only trust figure for /pricing: the real number of successful result
 // events in the last 7 days (the result / task_complete sink rows), straight
 // from the events store — never padded or cached. The page hides the figure
 // when this fails rather than guessing.
 if(p==='/api/stats/results-week' && method==='GET'){
  await ensureStore(env);
  const since=new Date(Date.now()-7*86400000).toISOString();
  const row=await env.DB.prepare("SELECT COUNT(*) AS n FROM shipsite_events WHERE name IN ('result','task_complete') AND occurred_at>=?").bind(since).first();
  return json({count:row?.n??0});
 }
 if(p.startsWith('/api/auth/')){await ensureStore(env);return auth(request,env);}
 if(p==='/api/_site/contact' && method==='POST'){
 if(request.headers.get('origin') && request.headers.get('origin')!==u.origin)return json({error:'invalid_origin'},403);
 const raw=await request.text(); if(raw.length>20000)return json({error:'invalid_message'},400);
 let d;try{d=JSON.parse(raw)}catch{return json({error:'invalid_json'},400)}
 if(!d || typeof d.email!=='string'||d.email.length>254||!/^\S+@\S+\.\S+$/.test(d.email))return json({error:'invalid_email'},400);
 if(typeof d.message!=='string'||!d.message.trim()||d.message.length>4000)return json({error:'invalid_message'},400);
 if(!/^[0-9a-f-]{36}$/i.test(d.request_id??''))return json({error:'invalid_request_id'},400);
 await ensureStore(env);
 const now=Math.floor(Date.now()/1000),win=Math.floor(now/3600)*3600;
 const key=await ipKey(request);
 const existing=await env.DB.prepare('SELECT email,message FROM shipsite_contact_messages WHERE request_id=?').bind(d.request_id).first();if(existing)return existing.email===d.email&&existing.message===d.message.trim()?json({ok:true}):json({error:'request_conflict'},409);
 const count=await env.DB.prepare("INSERT INTO rate_windows(scope,key_hash,window_start,hits,expires_at) VALUES('contact',?,?,1,?) ON CONFLICT(scope,key_hash,window_start) DO UPDATE SET hits=hits+1 RETURNING hits").bind(key,win,win+3600).first();if(count.hits>8)return json({error:'rate_limited'},429);
 await env.DB.prepare('INSERT INTO shipsite_contact_messages(id,request_id,email,message,created_at) VALUES(?,?,?,?,?) ON CONFLICT(request_id) DO NOTHING').bind(crypto.randomUUID(),d.request_id,d.email,d.message.trim(),now).run();return json({ok:true});
 }
 if(p==='/api/_site/events'){
  if(method!=='POST')return json({error:'method_not_allowed'},405);
  if(request.headers.get('origin') && request.headers.get('origin')!==u.origin)return json({error:'invalid_origin'},403);
  const raw=await request.text(); if(raw.length>4096)return json({error:'invalid_event'},400);
  let d;try{d=JSON.parse(raw)}catch{return json({error:'invalid_json'},400)}
  if(!d||typeof d!=='object'||Array.isArray(d))return json({error:'invalid_event'},400);
  const name=typeof d.name==='string'?d.name:'';
  if(RESERVED.has(name))return json({error:'reserved_event'},400);
  if(!EVENT_NAME.test(name)||!EVENTS.has(name))return json({error:'unknown_event'},400);
  const path=typeof d.path==='string'&&d.path.startsWith('/')&&d.path.length<=512?d.path:'/';
  // props: a JSON object of a few short scalar values (a format, a plan id, a
  // duration — never what the visitor typed or uploaded, never an email).
  // Long strings are truncated, not refused: the event itself stays honest.
  let props={};
  if(d.props!=null){
   if(typeof d.props!=='object'||Array.isArray(d.props))return json({error:'invalid_props'},400);
   const entries=Object.entries(d.props);
   if(entries.length>12)return json({error:'invalid_props'},400);
   for(const[k,v]of entries){
    if(!PROP_KEY.test(k))return json({error:'invalid_props'},400);
    if(typeof v==='boolean'||typeof v==='number')continue;
    if(typeof v!=='string')return json({error:'invalid_props'},400);
    if(v.length>120)return json({error:'invalid_props'},400);
   }
   props=Object.fromEntries(entries.map(([k,v])=>[k,typeof v==='string'&&v.length>120?v.slice(0,120):v]));
  }
  // The environment a row records is the Worker's own (the same
  // SHIPSITE_ENVIRONMENT var the served HTML carries to the snippet), never
  // a value a client claims.
  const environment=String(env.SHIPSITE_ENVIRONMENT??'production').toLowerCase()==='preview'?'preview':'production';
  const sid=typeof d.sid==='string'&&/^[0-9a-f]{16}$/.test(d.sid)?d.sid:'';
  await ensureStore(env);
  const nowMs=Date.now(),win=Math.floor(nowMs/1000/3600)*3600;
  // Rate-limit per visitor: QA's x-shipsite-qa-visit header when present,
  // else a hash of the connecting IP. 240 events an hour comfortably covers
  // a browsing-and-working visitor and still bounds abuse.
  const visitor=request.headers.get('x-shipsite-qa-visit')||await ipKey(request);
  const visitorHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(visitor))),x=>x.toString(16).padStart(2,'0')).join('');
  const hits=await env.DB.prepare("INSERT INTO rate_windows(scope,key_hash,window_start,hits,expires_at) VALUES('events',?,?,1,?) ON CONFLICT(scope,key_hash,window_start) DO UPDATE SET hits=hits+1 RETURNING hits").bind(visitorHash,win,win+3600).first();if(hits.hits>EVENTS_RATE_LIMIT)return json({error:'rate_limited'},429);
  const bytes=new Uint8Array(8);crypto.getRandomValues(bytes);const id='evt_'+Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
  await env.DB.prepare('INSERT INTO shipsite_events(id,name,path,props,occurred_at,sid) VALUES(?,?,?,?,?,?)').bind(id,name,path,JSON.stringify({...props,environment}),new Date(nowMs).toISOString(),sid).run();
  if(nowMs-lastPrune>600000){lastPrune=nowMs;await env.DB.prepare('DELETE FROM shipsite_events WHERE occurred_at<?').bind(new Date(nowMs-90*86400000).toISOString()).run();}
  return json({ok:true},202);
 }
 return json({error:'not_found'},404);
}
