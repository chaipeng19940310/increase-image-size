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
 // A failed sign-in never bounces back into an API route that would only start
 // the same sign-in again (the buyer would see Google in an endless loop and
 // never reach a payment page): it lands on the page whose Buy button was
 // pressed, which says what happened and offers the button again.
 const page=String(target||'/').startsWith('/api/pay/')?'/pricing/':(target||'/');
 return redirect(`${page}${page.includes('?')?'&':'?'}${stageQuery(code)}`);
};
// The page a failed callback should land on: the intent's own next step when we
// have one, else the same-origin page the browser came from, else the home page.
function backTo(request,origin,fallback){
 const ref=request.headers.get('referer');
 if(ref){try{const r=new URL(ref);if(r.origin===origin&&!r.pathname.startsWith('/api/'))return r.pathname+r.search||'/';}catch{/* ignore */}}
 return fallback;
}
const sessionCookie=(name,val,age)=>`${name}=${val}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
// The readable hint: the header asks /api/auth/me only while this cookie is present,
// so document.cookie has to be able to read it — never HttpOnly. It carries no secret
// (the session token itself stays in the HttpOnly shipsite_session cookie).
const hintCookie=(name,val,age)=>`${name}=${val}; Path=/; Secure; SameSite=Lax; Max-Age=${age}`;
const loginCookie=(name,val,age)=>`__Host-${name}=${val}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
function token(request,name){const prefix=name+'=';return request.headers.get('Cookie')?.split(';').map(c=>c.trim()).find(c=>c.startsWith(prefix))?.slice(prefix.length)||null;}
function redirect(to,...cookies){const headers=new Headers({Location:to,'Cache-Control':'no-store'});for(const c of cookies)headers.append('Set-Cookie',c);return new Response(null,{status:302,headers});}
// Every step a buyer takes on the way to a paid plan is recorded, not only the
// checkout itself: a visitor who asks to sign in and never reaches Stripe has to
// leave a trace (owner ask orq_r1h902ecju: record every checkout open, error and
// sign-in request). A failed write never fails the sign-in.
async function record(env,name,props){
 try{await env.DB.prepare('INSERT INTO shipsite_events(id,name,path,props,occurred_at) VALUES(?,?,?,?,?)').bind('evs_'+hex(crypto.getRandomValues(new Uint8Array(8))),name,'/api/auth',JSON.stringify(props&&typeof props==='object'?props:{}),new Date().toISOString()).run();}
 catch(e){console.log('auth-event-write-failed:'+name);}
}
const b64url=s=>btoa(String(s)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64url=s=>{try{const b=String(s||'').replace(/-/g,'+').replace(/_/g,'/');return atob(b+'='.repeat((4-(b.length%4))%4));}catch{return '';}};
// The plan a destination asks for, for the record only: the destination itself is
// always re-checked by safeNext before it is followed.
function destinationOf(next){
 const value=String(next||'');
 if(value.startsWith('/api/pay/checkout')){try{return 'checkout:'+(new URLSearchParams(value.split('?')[1]||'').get('plan')||'');}catch{return 'checkout';}}
 if(value.startsWith('/api/pay/portal'))return 'portal';
 return 'account';
}
function clearSessionCookies(){return [sessionCookie('shipsite_session','',0),hintCookie('shipsite_session_hint','',0),loginCookie('session','',0)];}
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
 if(head.alg!=='RS256'||body.aud!==client||!['accounts.google.com','https://accounts.google.com'].includes(body.iss)||!Number.isFinite(body.exp)||body.exp<seconds()-SKEW||(nonce!=null&&body.nonce!==nonce)||typeof body.sub!=='string'||!body.sub||body.email_verified!==true||typeof body.email!=='string')return null;
 let keys=await jwks();
 let jwk=keys.find(k=>k.kid===head.kid);
 if(!jwk&&jwksCache){ // maybe Google rotated keys since the cache was filled
  try{jwksCache={keys:await fetchJwks(),expires:Date.now()+3600000};jwk=jwksCache.keys.find(k=>k.kid===head.kid);}catch{/* keep the cached set */}}
 if(!jwk)return null;
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,unbase64(c),encode.encode(`${a}.${b}`))?body:null;
 }catch{return null;}
}
const GOOGLE_ISS=['accounts.google.com','https://accounts.google.com'];
// The id_token's payload without checking its signature: used only to decide how
// this sign-in may be completed — never to trust an identity by itself.
function tokenClaims(jwt){
 try{
  const [a,b]=String(jwt||'').split('.');
  const parse=s=>JSON.parse(new TextDecoder().decode(unbase64(s)));
  parse(a);
  return parse(b);
 }catch{return null;}
}
// Google's userinfo endpoint, asked with the access token just issued to this
// client for this code: the source of truth when the id_token's own claims are
// incomplete (it carries no email_verified) or could not be checked here, and the
// completion route when the sign-in intent row is gone.
async function userinfoProfile(accessToken){
 if(!accessToken)return null;
 try{
  const r=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{authorization:`Bearer ${accessToken}`,accept:'application/json'}});
  if(!r.ok){console.log('auth-debug: userinfo_'+r.status);return null;}
  const b=await r.json();
  if(typeof b?.sub!=='string'||!b.sub||typeof b.email!=='string'||!b.email)return null;
  if(b.email_verified!==true&&b.email_verified!=='true')return null;
  return {sub:b.sub,email:b.email,name:typeof b.name==='string'?b.name:null,picture:typeof b.picture==='string'?b.picture:null};
 }catch(e){console.log('auth-debug: userinfo_error');return null;}
}
// Who this sign-in belongs to: the id_token's verified claims when they are
// complete, else Google's userinfo answer for the same access token. A token
// minted for another client, or for another issuer, is never accepted.
async function profileOf(idToken,accessToken,client,nonce){
 const payload=tokenClaims(idToken);
 if(!payload||payload.aud!==client||!GOOGLE_ISS.includes(payload.iss))return null;
 const verified=await claims(idToken,client,nonce);
 if(verified&&typeof verified.email==='string'&&verified.email)return {sub:verified.sub,email:verified.email,name:typeof verified.name==='string'?verified.name:null,picture:typeof verified.picture==='string'?verified.picture:null};
 const info=await userinfoProfile(accessToken);
 if(!info)return null;
 if(typeof payload.sub==='string'&&payload.sub&&payload.sub!==info.sub)return null;
 return info;
}
// The Google client registers one callback per origin — the site's own public
// one. A visitor who arrives on the site's www host must still be able to sign
// in, so in production the flow runs on the canonical origin (Google rejects an
// unregistered redirect_uri with "redirect_uri_mismatch" before the visitor ever
// gets back). The __Host-login cookie set on www is never sent to the apex, which
// the state-only intent lookup already covers; the state rides back inside its
// own second segment.
function authOrigin(request,env){
 const u=new URL(request.url);
 if(env.SHIPSITE_ENVIRONMENT!=='production'||!env.NEXT_PUBLIC_SITE_URL)return u.origin;
 let site=null;
 try{site=new URL(env.NEXT_PUBLIC_SITE_URL);}catch{return u.origin;}
 if(!site.host||site.host===u.host)return u.origin;
 if(u.host===`www.${site.host}`||site.host===`www.${u.host}`)return site.origin;
 return u.origin;
}
function safeNext(value){
 if (['/','/pricing/','/api/pay/portal'].includes(value)) return value;
 if (!value?.startsWith('/api/pay/checkout?')) return '/';
 const params=new URLSearchParams(value.slice('/api/pay/checkout?'.length));
 if (!['pro','pro-annual','studio','studio-annual'].includes(params.get('plan'))) return '/';
 if ([...params].some(([key,val])=>key==='probe'?val!=='1':(!['plan','sfr','offer','variant','moment'].includes(key)||!/^[a-z0-9_:.,-]{1,120}$/i.test(val)))) return '/';
 return '/api/pay/checkout?'+params.toString();
}
export async function auth(request,env){
 const u=new URL(request.url),p=u.pathname,now=seconds(),cb=authOrigin(request,env)+'/api/auth/google/callback';
 if(p==='/api/auth/config'&&request.method==='GET')return json({sign_in_ready:!!(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET)});
 if(p==='/api/auth/me'&&request.method==='GET'){const a=await identity(request,env);if(!a)return json({signedIn:false},401);
  // The entitlement rows the webhook granted: the tier to show and whether a
  // paid subscription is live. A failed entitlement read never hides the session.
  let plan='free',subscribed=false;
  try{const row=await env.DB.prepare("SELECT tier FROM plans WHERE account_id=? AND paid_until>? AND status IN ('active','trialing','past_due')").bind(a.id,now).first();if(row){plan=String(row.tier||'free');subscribed=true;}}catch{console.log('auth-me-plan-lookup-failed');}
  return json({signedIn:true,user:{name:a.name||a.email,email:a.email,picture:a.picture||null},plan,subscription:subscribed});}
 if(p==='/api/auth/logout'&&(request.method==='POST'||request.method==='GET')){
  // POST (the site's own fetch callers) carries an Origin check; a browser
  // navigation cannot be relied on to send one, so GET skips it.
  if(request.method==='POST'&&request.headers.get('Origin')!==u.origin)return json({error:'invalid_origin'},403);
  const t=token(request,'shipsite_session')||token(request,'__Host-session');if(t){const digest=await hash(t);await env.DB.batch([env.DB.prepare('DELETE FROM shipsite_sessions WHERE token_hash=?').bind(digest),env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(digest)]);}
  // A browser navigation (signed-out click on a page control) lands back on the
  // page it came from; a fetch caller keeps its JSON answer. Both get the
  // session cookies cleared.
  const wantsRedirect=(request.headers.get('accept')||'').includes('text/html');
  const r=wantsRedirect?new Response(null,{status:303,headers:{Location:'/'}}):json({ok:true});
  for(const c of clearSessionCookies())r.headers.append('Set-Cookie',c);return r;
 }
 if(request.method!=='GET')return json({error:'method_not_allowed'},405);
 if(p==='/api/auth/google/start'){
  if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET)return bounce(request,'login_unavailable',503,'Google sign-in is not connected yet. Please try again later.',backTo(request,u.origin,'/'));
  const next=safeNext(u.searchParams.get('returnTo')||u.searchParams.get('next')||'/');const nonce=random(),browser=random();
  // The destination rides inside the state (its third segment) beside the intent
  // row, so a buyer who takes longer on Google's own screens than the row's ten
  // minutes (a password reset, two-factor) still comes back to the checkout they
  // pressed instead of the home page, with the purchase lost and nothing recorded.
  const state=`${random()}.${browser}.${b64url(next)}`;
  // The browser id rides inside state as well: mobile browsers (Chrome/Safari on
  // iOS) can drop the __Host-login cookie during the cross-site round trip back
  // from Google, and the callback then still finds the intent by state's second part.
  const intent=await env.DB.prepare('INSERT INTO login_intents(state_hash,browser_hash,nonce,next,expires_at) VALUES(?,?,?,?,?)').bind(await hash(state),await hash(browser),nonce,next,now+600).run();
  if(!intent?.success||intent.meta?.changes===0)throw new Error('Login intent not saved');

  const tracking=(async()=>{
   let signed_in=null;
   try{signed_in=Boolean(await account(request,env));}
   catch{console.log('auth-account-lookup-failed:signin_started');}
   await record(env,'signin_started',{destination:destinationOf(next),signed_in});
  })().catch(()=>console.log('auth-tracking-failed:signin_started'));
  try{
   // Use the current Worker request lifetime without threading ctx through the router.
   const {waitUntil}=await import('cloudflare:workers');
   waitUntil(tracking);
  }catch{
   // Outside Workers, allow only a short best-effort flush.
   let timer;
   try{await Promise.race([tracking,new Promise(resolve=>{timer=setTimeout(resolve,150);})]);}
   finally{clearTimeout(timer);}
  }
  const params=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:cb,response_type:'code',scope:'openid email profile',state,nonce});
  return redirect('https://accounts.google.com/o/oauth2/v2/auth?'+params,loginCookie('login',browser,600));
 }
 if(p==='/api/auth/google/callback'){
  const res=await googleCallback(request,env,u,now,cb);
  await recordSigninOutcome(env,res);
  return res;
 }
 return json({error:'not_found'},404);
}

/** What Google sent the visitor back with: recorded as one outcome per attempt. */
async function recordSigninOutcome(env,res){
 const loc=res.headers.get('Location')||'';
 if(!loc){if(res.status>=400)await record(env,'signin_failed',{stage:'page',status:res.status});return;}
 let query='';try{query=loc.split('?')[1]||'';}catch{}
 const params=new URLSearchParams(query);
 const failed=params.get('signin')==='failed';
 await record(env,failed?'signin_failed':'signin_completed',{stage:params.get('stage')||null,destination:destinationOf(loc),status:res.status});
}

async function googleCallback(request,env,u,now,cb){
  // A visitor reaches this route as a page navigation. Nothing in the body may
  // answer a bare 500 or a JSON object to a browser: every failure, an
  // unexpected throw included, bounces back to the page with ?signin=failed&stage=… .
  let next=backTo(request,u.origin,'/');
  try{
  const state=u.searchParams.get('state'),code=u.searchParams.get('code'),browser=token(request,'__Host-login')||(state&&/^[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}(?:\.[A-Za-z0-9_-]+)?$/.test(state)?state.split('.')[1]:'');
  if(u.searchParams.get('error')==='access_denied')return bounce(request,'login_denied',403,'You declined the Google sign-in request. To finish signing in, start again and choose Allow.',next);
 if(!state)return bounce(request,'invalid_callback',400,'This sign-in link has expired or was opened in a different browser. Please try signing in again.',next);
 // The intent is READ here, never consumed: it is deleted only once the
 // sign-in has fully succeeded, so a transient Google or database failure
 // inside its 10-minute window stays retryable with the same state.
 const stateHash=await hash(state);
 let intent=null;
 if(browser)intent=await env.DB.prepare('SELECT state_hash,nonce,next FROM login_intents WHERE state_hash=? AND browser_hash=? AND expires_at>?').bind(stateHash,await hash(browser),now).first();
 // The state's first segment is 64 hex characters of server entropy, so a state
 // this Worker never issued cannot be guessed: matching it without the browser
 // cookie loses no CSRF protection. A __Host-login cookie dropped in the
 // cross-site round trip (iOS/Safari) or overwritten by a newer tab must not
 // fail a sign-in. A database error here is not "no intent row": it propagates
 // to the outer catch, which bounces stage=login_unavailable and leaves the
 // intent in place, so the same state can be tried again.
 if(!intent)intent=await env.DB.prepare('SELECT state_hash,nonce,next FROM login_intents WHERE state_hash=? AND expires_at>?').bind(stateHash,now).first();
 // Last resort: the intent expired or its row is gone. The sign-in is finished
 // from the code alone, accepted only with an id_token minted for this client
 // (aud, iss and sub) and a code that was never exchanged before.
 if(!intent)console.log('auth-debug: intent_missing');
 if(intent?.next)next=safeNext(intent.next);
 // The intent row is gone (expired or lost): the destination this state was
 // issued for still rides inside it, so the sign-in finishes where it started —
 // at the checkout the buyer pressed — instead of on the home page. safeNext
 // checks it exactly as it checks an intent's own destination.
 else{const carried=unb64url(String(state||'').split('.')[2]);if(carried)next=safeNext(carried);}
 if(!code)return bounce(request,'invalid_callback',400,'Sign-in did not complete. Please try signing in again.',next);
  try{
   const resp=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,code,grant_type:'authorization_code',redirect_uri:cb})});
   if(!resp.ok){
    // A short, distinct English reason per case; never Google's raw body. The
    // stage travels with it so the page says the same thing the visitor is owed:
    // a Google outage is retryable (login_unavailable), an expired or already
    // exchanged code is not (invalid_callback), a refusal is login_denied.
    let stage='login_unavailable',reason='Google sign-in did not complete. Please try signing in again.';
    if(resp.status===400||resp.status===401){
     stage='invalid_callback';
     try{const b=await resp.json();if(b&&b.error==='access_denied'){stage='login_denied';reason='You declined the Google sign-in request. To finish signing in, start again and choose Allow.';}else reason='Your sign-in request has expired or was already used. Please try signing in again.';}catch{/* keep the default */}
    }else if(resp.status>=500)reason='Google is temporarily having trouble. Please wait a moment and try signing in again.';
    return bounce(request,stage,resp.status>=500?502:403,reason,next);
   }
   const body=await resp.json();
   // A code is single use: claim it before any account or session row is
   // written, so a duplicate submit is refused instead of storing a second
   // session. Claimed only after the exchange succeeded, so a transient failure
   // inside the intent's window stays retryable with the same state and code.
   let claimed=true;
   try{
    claimed=Boolean(await env.DB.prepare('INSERT INTO auth_code_uses(code_hash,used_at) VALUES(?,?) ON CONFLICT(code_hash) DO NOTHING RETURNING code_hash').bind(await hash(code),now).first());
   }catch(e){console.log('auth-debug: code_claim_failed');}
   if(!claimed){console.log('auth-debug: code_reused');return bounce(request,'invalid_callback',400,'That sign-in has already been used. Please try signing in again.',next);}
   // The id_token's claims when they are complete; Google's userinfo endpoint
   // with the access token just issued for this code when they are not — and
   // always when the id_token carries no email_verified, where userinfo is the
   // source of truth.
   const profile=await profileOf(body.id_token,body.access_token,env.GOOGLE_CLIENT_ID,intent?.nonce||null);
   if(!profile){console.log('auth-debug: profile_unverified');return bounce(request,'login_unverified',403,'We could not verify your Google account. Please try signing in again.',next);}
   await env.DB.prepare('INSERT INTO accounts(id,google_sub,created_at,email,name) VALUES(?,?,?,?,?) ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email,name=excluded.name').bind(crypto.randomUUID(),profile.sub,now,profile.email,profile.name||profile.email).run();
   const t=random(),expires=new Date((now+2592000)*1000).toISOString();
   await env.DB.prepare('INSERT INTO shipsite_sessions(id,token_hash,user_sub,user_email,expires_at) VALUES(?,?,?,?,?) ON CONFLICT(token_hash) DO NOTHING').bind(crypto.randomUUID(),await hash(t),profile.sub,profile.email,expires).run();
   // The sign-in is complete: the intent has done its job.
   try{await env.DB.prepare('DELETE FROM login_intents WHERE state_hash=?').bind(stateHash).run();}catch(e){console.log('auth-debug: intent_delete_failed');}
   const headers=[loginCookie('login','',0),sessionCookie('shipsite_session',t,2592000),hintCookie('shipsite_session_hint','1',2592000),loginCookie('session','',0)];
   return redirect(next,...headers);
   }catch(e){console.log('auth-debug: token_exchange_failed');return bounce(request,'login_unavailable',502,'Google sign-in is temporarily unavailable. Please try again.',next);}
  }catch(e){console.log('auth-debug: callback_exception');return bounce(request,'login_unavailable',503,'Sign-in could not be completed just now. Please try again in a moment.',next);}
}
