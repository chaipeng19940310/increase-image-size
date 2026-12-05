const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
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
 const now=Math.floor(Date.now()/1000),win=Math.floor(now/3600)*3600;
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(request.headers.get('CF-Connecting-IP')||'local'));const key=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 const existing=await env.DB.prepare('SELECT email,message FROM shipsite_contact_messages WHERE request_id=?').bind(d.request_id).first();if(existing)return existing.email===d.email&&existing.message===d.message.trim()?json({ok:true}):json({error:'request_conflict'},409);
 const count=await env.DB.prepare("INSERT INTO rate_windows(scope,key_hash,window_start,hits,expires_at) VALUES('contact',?,?,1,?) ON CONFLICT(scope,key_hash,window_start) DO UPDATE SET hits=hits+1 RETURNING hits").bind(key,win,win+3600).first();if(count.hits>8)return json({error:'rate_limited'},429);
 await env.DB.prepare('INSERT INTO shipsite_contact_messages(id,request_id,email,message,created_at) VALUES(?,?,?,?,?) ON CONFLICT(request_id) DO NOTHING').bind(crypto.randomUUID(),d.request_id,d.email,d.message.trim(),now).run();return json({ok:true});
 }
 return json({error:'not_found'},404);
}
