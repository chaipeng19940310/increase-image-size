const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
// A scratch local D1 (QA's tool smoke runs this Worker on one) has no
// migrations applied, so the routes below must still answer there. Once per
// isolate, create exactly the tables migrations/0001_storage.sql and
// migrations/0002_events.sql define for them — same DDL, idempotent, so a
// properly migrated database is unchanged.
let storeReady=null;
function ensureStore(env){
 storeReady??=env.DB.batch([
  env.DB.prepare("CREATE TABLE IF NOT EXISTS rate_windows (scope TEXT NOT NULL, key_hash TEXT NOT NULL, window_start INTEGER NOT NULL, hits INTEGER NOT NULL, expires_at INTEGER NOT NULL, PRIMARY KEY(scope,key_hash,window_start))"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS shipsite_contact_messages (id TEXT PRIMARY KEY, request_id TEXT UNIQUE, email TEXT NOT NULL, message TEXT NOT NULL, created_at INTEGER NOT NULL)"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL DEFAULT '', props TEXT NOT NULL DEFAULT '{}', occurred_at TEXT NOT NULL, sid TEXT NOT NULL DEFAULT '')"),
  env.DB.prepare('CREATE INDEX IF NOT EXISTS shipsite_events_occurred_at ON shipsite_events (occurred_at)')
 ]).catch(e=>{storeReady=null;throw e});
 return storeReady;
}
export async function api(request,env){
 const u=new URL(request.url),p=u.pathname,method=request.method;
 if(p==='/api/auth/config' && method==='GET')return json({sign_in_ready:Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)});
 if(p==='/api/auth/google/start' && (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET))return request.headers.get('accept')?.includes('text/html')?Response.redirect(u.origin+'/',302):json({error:'google_auth_not_configured'},409);
 if(p==='/api/auth/me' && method==='GET' && !request.headers.get('cookie'))return json({signed_in:false,account_id:null});
 if(p==='/api/_site/contact' && method==='POST'){
 if(request.headers.get('origin') && request.headers.get('origin')!==u.origin)return json({error:'invalid_origin'},403);
 const raw=await request.text(); if(raw.length>20000)return json({error:'invalid_message'},400);
 let d;try{d=JSON.parse(raw)}catch{return json({error:'invalid_json'},400)}
 if(!d || typeof d.email!=='string'||d.email.length>254||!/^\S+@\S+\.\S+$/.test(d.email))return json({error:'invalid_email'},400);
 if(typeof d.message!=='string'||!d.message.trim()||d.message.length>4000)return json({error:'invalid_message'},400);
 if(!/^[0-9a-f-]{36}$/i.test(d.request_id??''))return json({error:'invalid_request_id'},400);
 await ensureStore(env);
 const now=Math.floor(Date.now()/1000),win=Math.floor(now/3600)*3600;
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(request.headers.get('CF-Connecting-IP')||'local'));const key=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 const existing=await env.DB.prepare('SELECT email,message FROM shipsite_contact_messages WHERE request_id=?').bind(d.request_id).first();if(existing)return existing.email===d.email&&existing.message===d.message.trim()?json({ok:true}):json({error:'request_conflict'},409);
 const count=await env.DB.prepare("INSERT INTO rate_windows(scope,key_hash,window_start,hits,expires_at) VALUES('contact',?,?,1,?) ON CONFLICT(scope,key_hash,window_start) DO UPDATE SET hits=hits+1 RETURNING hits").bind(key,win,win+3600).first();if(count.hits>8)return json({error:'rate_limited'},429);
 await env.DB.prepare('INSERT INTO shipsite_contact_messages(id,request_id,email,message,created_at) VALUES(?,?,?,?,?) ON CONFLICT(request_id) DO NOTHING').bind(crypto.randomUUID(),d.request_id,d.email,d.message.trim(),now).run();return json({ok:true});
 }
 if(p==='/api/_site/events' && method!=='POST')return json({error:'method_not_allowed'},405);
 if(p==='/api/_site/events'){
 const raw=await request.text(); if(raw.length>4000)return json({error:'invalid_body'},400);
 let d;try{d=JSON.parse(raw)}catch{return json({error:'invalid_json'},400)}
 if(!d || typeof d.name!=='string' || !/^[a-z][a-z0-9_]{1,39}$/.test(d.name))return json({error:'invalid_name'},400);
 if(d.name==='purchase'||d.name==='refund'||d.name==='checkout_started'||d.name==='checkout_completed'||d.name.startsWith('evs_'))return json({error:'reserved_name'},400);
 const path=typeof d.path==='string'?d.path.slice(0,256):'';
 if(d.props!=null && (typeof d.props!=='object'||Array.isArray(d.props)))return json({error:'invalid_props'},400);
 const entries=Object.entries(d.props??{}).filter(([k,v])=>typeof k==='string'&&k.length<=40&&(typeof v==='number'||typeof v==='boolean'||(typeof v==='string'&&v.length<=120))).slice(0,12);
 const sid=typeof d.sid==='string'&&/^[0-9a-f]{16}$/.test(d.sid)?d.sid:'';
 await ensureStore(env);
 const now=Math.floor(Date.now()/1000),win=Math.floor(now/3600)*3600;
 const visitor=request.headers.get('x-shipsite-qa-visit')||request.headers.get('CF-Connecting-IP')||'local';
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(visitor));const key=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 const count=await env.DB.prepare("INSERT INTO rate_windows(scope,key_hash,window_start,hits,expires_at) VALUES('events',?,?,1,?) ON CONFLICT(scope,key_hash,window_start) DO UPDATE SET hits=hits+1 RETURNING hits").bind(key,win,win+3600).first();if(count.hits>240)return json({error:'rate_limited'},429);
 const id='evt_'+Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,'0')).join('');
 await env.DB.prepare('INSERT INTO shipsite_events(id,name,path,props,occurred_at,sid) VALUES(?,?,?,?,?,?)').bind(id,d.name,path,JSON.stringify(Object.fromEntries(entries)),new Date().toISOString(),sid).run();
 if(count.hits===1)await env.DB.prepare('DELETE FROM shipsite_events WHERE occurred_at < ?').bind(new Date(Date.now()-90*24*3600*1000).toISOString()).run();
 return json({ok:true});
 }
 return json({error:'not_found'},404);
}
