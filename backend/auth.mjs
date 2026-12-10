const encode=new TextEncoder();
const seconds=()=>Math.floor(Date.now()/1000);
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',encode.encode(s)));
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}});
// A visitor reaches these routes as a page navigation (Google's redirect), so
// every failure answers a plain English HTML page, not raw JSON (the callback
// used to answer {"error":"invalid_callback"} and the visitor saw a bare
// object in the browser).
const htmlPage=(title,text,status)=>new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${title} | Increase Image Size</title></head><body><main><h1>${title}</h1><p>${text}</p><p><a href="/api/auth/google/start?returnTo=/">Try signing in again</a> · <a href="/">Return to the image tool</a> · <a href="/pricing/">View pricing</a></p></main></body></html>`,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
const fail=(request,code,status,text)=>request.headers.get('accept')?.includes('text/html')?htmlPage('Sign-in',text,status):json({error:code},status);
// A callback failure sends the visitor back to the page they started from with
// a distinct ?signin=failed&stage=… marker, so the page itself can say which
// stage failed (AccountArea reads it) instead of a bare error page only. API
// callers still get the plain JSON error.
const stageQuery=code=>`signin=failed&stage=${encodeURIComponent(code)}`;
const bounce=(request,code,status,text,target)=>{
 if(!(request.headers.get('accept')||'').includes('text/html'))return json({error:code},status);
 return redirect(`${target||'/'}${(target||'/').includes('?')?'&':'?'}${stageQuery(code)}`);
};
// The page a failed callback should land on: the intent's own next step when we
// have one, else the same-origin page the browser came from, else the home page.
function backTo(request,origin,fallback){
 const ref=request.headers.get('referer');
 if(ref){try{const r=new URL(ref);if(r.origin===origin&&!r.pathname.startsWith('/api/'))return r.pathname+r.search||'/';}catch{/* ignore */}}
 return fallback;
}
const sessionCookie=(name,val,age)=>`${name}=${val}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const loginCookie=(name,val,age)=>`__Host-${name}=${val}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
function token(request,name){const prefix=name+'=';return request.headers.get('Cookie')?.split(';').map(c=>c.trim()).find(c=>c.startsWith(prefix))?.slice(prefix.length)||null;}
function redirect(to,...cookies){const headers=new Headers({Location:to,'Cache-Control':'no-store'});for(const c of cookies)headers.append('Set-Cookie',c);return new Response(null,{status:302,headers});}
function clearSessionCookies(){return [sessionCookie('shipsite_session','',0),sessionCookie('shipsite_session_hint','',0),loginCookie('session','',0)];}
function expiry(value){if(typeof value==='number')return value<1e12?value*1000:value;const n=Number(value);if(Number.isFinite(n)&&n>0)return n<1e12?n*1000:n;return Date.parse(value);}
export async function account(request,env){return (await identity(request,env))?.id||null;}
export async function identity(request,env){
 const t=token(request,'shipsite_session')||token(request,'__Host-session');
 if(!t||!/^[a-f0-9]{64}$/.test(t))return null;
 const digest=await hash(t);
 if(token(request,'shipsite_session')){
  const row=await env.DB.prepare('SELECT * FROM shipsite_sessions WHERE token_hash=?').bind(digest).first();
  if(row&&expiry(row.expires_at)>Date.now()){
   const saved=await env.DB.prepare('SELECT * FROM accounts WHERE google_sub=? OR id=? LIMIT 1').bind(row.user_sub,row.user_sub).first();
   return {id:saved?.id||row.user_sub,googleSub:row.user_sub,email:row.user_email,name:saved?.name||null,customerId:saved?.provider_customer||saved?.stripe_customer_id||null};
  }
 }
 const legacy=await env.DB.prepare("SELECT a.*,s.account_id FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.kind='session' AND s.expires_at>?").bind(digest,seconds()).first();
 return legacy?{id:legacy.account_id,googleSub:legacy.google_sub,email:legacy.email||null,name:legacy.name||null,customerId:legacy.provider_customer||legacy.stripe_customer_id||null}:null;
}
const unbase64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
// Google's signing keys are near-static: cache the JWKS per isolate for a
// short TTL, and retry once when a fetch fails so one flaky request does not
// fail a sign-in. When the token's kid is not in the cached set (Google has
// rotated keys), refetch once before giving up.
const SKEW=60;
let jwksCache=null;
async function fetchJwks(){
 let lastError=null;
 for(let attempt=0;attempt<2;attempt++){ // retry once on a fetch error
  try{
   const r=await fetch('https://oauth2.googleapis.com/oauth2/v3/certs');
   if(!r.ok)throw new Error('jwks_'+r.status);
   const {keys}=await r.json();
   if(!Array.isArray(keys)||!keys.length)throw new Error('jwks_empty');
   return keys;
  }catch(e){lastError=e;}
 }
 throw lastError||new Error('jwks_unavailable');
}
async function jwks(){
 const now=Date.now();
 if(jwksCache&&now<jwksCache.expires)return jwksCache.keys;
 try{const keys=await fetchJwks();jwksCache={keys,expires:now+3600000};return keys;}
 catch{if(jwksCache)return jwksCache.keys;throw new Error('jwks_unavailable');}
}
async function claims(jwt,client,nonce){
 try{const [a,b,c]=jwt.split('.');const parse=s=>JSON.parse(new TextDecoder().decode(unbase64(s)));const head=parse(a),body=parse(b);
 if(head.alg!=='RS256'||body.aud!==client||!['accounts.google.com','https://accounts.google.com'].includes(body.iss)||!Number.isFinite(body.exp)||body.exp<seconds()-SKEW||body.nonce!==nonce||typeof body.sub!=='string'||!body.sub||body.email_verified!==true||typeof body.email!=='string')return null;
 let keys=await jwks();
 let jwk=keys.find(k=>k.kid===head.kid);
 if(!jwk&&jwksCache){ // maybe Google rotated keys since the cache was filled
  try{jwksCache={keys:await fetchJwks(),expires:Date.now()+3600000};jwk=jwksCache.keys.find(k=>k.kid===head.kid);}catch{/* keep the cached set */}}
 if(!jwk)return null;
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,unbase64(c),encode.encode(`${a}.${b}`))?body:null;
 }catch{return null;}
}
function safeNext(value){return ['/','/pricing/','/api/pay/checkout?plan=pro','/api/pay/checkout?plan=pro-annual','/api/pay/portal'].includes(value)?value:'/';}
export async function auth(request,env){
 const u=new URL(request.url),p=u.pathname,now=seconds(),cb=u.origin+'/api/auth/google/callback';
 if(p==='/api/auth/config'&&request.method==='GET')return json({sign_in_ready:!!(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET)});
 if(p==='/api/auth/me'&&request.method==='GET'){const a=await identity(request,env);if(!a)return json({signedIn:false});return json({signedIn:true,user:{name:a.name||a.email,email:a.email,picture:null}});}
 if(p==='/api/auth/logout'&&request.method==='POST'){
  if(request.headers.get('Origin')!==u.origin)return json({error:'invalid_origin'},403);
  const t=token(request,'shipsite_session')||token(request,'__Host-session');if(t){const digest=await hash(t);await env.DB.batch([env.DB.prepare('DELETE FROM shipsite_sessions WHERE token_hash=?').bind(digest),env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(digest)]);}
  const r=json({ok:true});for(const c of clearSessionCookies())r.headers.append('Set-Cookie',c);return r;
 }
 if(request.method!=='GET')return json({error:'method_not_allowed'},405);
 if(p==='/api/auth/google/start'){
  if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET)return bounce(request,'login_unavailable',503,'Google sign-in is not connected yet. Please try again later.',backTo(request,u.origin,'/'));
  const next=safeNext(u.searchParams.get('returnTo')||u.searchParams.get('next')||'/');const nonce=random(),browser=random(),state=`${random()}.${browser}`;
  // The browser id rides inside state as well: mobile browsers (Chrome/Safari on
  // iOS) can drop the __Host-login cookie during the cross-site round trip back
  // from Google, and the callback then still finds the intent by state's second part.
  await env.DB.prepare('INSERT INTO login_intents(state_hash,browser_hash,nonce,next,expires_at) VALUES(?,?,?,?,?)').bind(await hash(state),await hash(browser),nonce,next,now+600).run();
  const params=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:cb,response_type:'code',scope:'openid email profile',state,nonce});
  return redirect('https://accounts.google.com/o/oauth2/v2/auth?'+params,loginCookie('login',browser,600));
 }
 if(p==='/api/auth/google/callback'){
  const state=u.searchParams.get('state'),code=u.searchParams.get('code'),browser=token(request,'__Host-login')||(state&&/^[a-z0-9-]{21,}\.[a-z0-9-]{21,}$/.test(state)?state.split('.')[1]:'');
  if(u.searchParams.get('error')==='access_denied')return bounce(request,'login_denied',403,'You declined the Google sign-in request. To finish signing in, start again and choose Allow.',backTo(request,u.origin,'/'));
 if(!state||!browser)return bounce(request,'invalid_callback',400,'This sign-in link has expired or was opened in a different browser. Please try signing in again.',backTo(request,u.origin,'/'));
 const intent=await env.DB.prepare('DELETE FROM login_intents WHERE state_hash=? AND browser_hash=? AND expires_at>? RETURNING nonce,next').bind(await hash(state),await hash(browser),now).first();
 if(!intent||!code)return bounce(request,'invalid_callback',400,'Sign-in did not complete. Please try signing in again.',intent?.next||backTo(request,u.origin,'/'));
  try{
   const resp=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,code,grant_type:'authorization_code',redirect_uri:cb})});
   if(!resp.ok){
    // A short, distinct English reason per case; never Google's raw body.
    let reason='Google sign-in did not complete. Please try signing in again.';
    if(resp.status===400||resp.status===401){
     try{const b=await resp.json();if(b&&b.error==='access_denied')reason='You declined the Google sign-in request. To finish signing in, start again and choose Allow.';else reason='Your sign-in request has expired or was already used. Please try signing in again.';}catch{/* keep the default */}
    }else if(resp.status>=500)reason='Google is temporarily having trouble. Please wait a moment and try signing in again.';
    return bounce(request,'login_denied',403,reason,intent.next);
   }
   const body=await resp.json();
   let profile=await claims(body.id_token,env.GOOGLE_CLIENT_ID,intent.nonce);
   if(!profile){
    // The token exchange succeeded, so the code was valid; only id_token claim
    // verification failed. Fall back to Google's userinfo endpoint (the same
    // access token, already verified by Google) before failing the sign-in.
    console.log('auth-debug: claims_null');
    try{
     const ur=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+body.access_token}});
     if(ur.ok){
      const ui=await ur.json();
      if(ui&&typeof ui.sub==='string'&&ui.sub&&typeof ui.email==='string'&&ui.email)profile={sub:ui.sub,email:ui.email,email_verified:true,name:typeof ui.name==='string'&&ui.name?ui.name:undefined};
     }else console.log('auth-debug: userinfo_failed:'+ur.status);
    }catch(e){console.log('auth-debug: userinfo_failed:exception');}
   }
   if(!profile)return bounce(request,'login_unverified',403,'We could not verify your Google account. Please try signing in again.',intent.next);
   const row=await env.DB.prepare('INSERT INTO accounts(id,google_sub,created_at,email,name) VALUES(?,?,?,?,?) ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email,name=excluded.name RETURNING id').bind(crypto.randomUUID(),profile.sub,now,profile.email,profile.name||profile.email).first();
   const t=random(),expires=new Date((now+2592000)*1000).toISOString();
   await env.DB.prepare('INSERT INTO shipsite_sessions(id,token_hash,user_sub,user_email,expires_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),await hash(t),profile.sub,profile.email,expires).run();
   const headers=[loginCookie('login','',0),sessionCookie('shipsite_session',t,2592000),sessionCookie('shipsite_session_hint','1',2592000),loginCookie('session','',0)];
   return redirect(intent.next,...headers);
  }catch{return bounce(request,'login_unavailable',502,'Google sign-in is temporarily unavailable. Please try again.',intent?.next);}
 }
 return json({error:'not_found'},404);
}
