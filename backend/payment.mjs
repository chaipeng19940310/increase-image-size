import {account} from './auth.mjs';
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}});
const jump=location=>new Response(null,{status:303,headers:{Location:location,'Cache-Control':'no-store'}});
const seconds=()=>Math.floor(Date.now()/1000);
// One source of truth for both the public allowance response and enforcement.
export const PLAN_LIMITS={free:{batch_images_per_task:1,saved_presets:0,size_report_images_per_month:0,max_file_size_mb:25},pro:{batch_images_per_task:30,batch_images_per_month:300,saved_presets:10,size_report_images_per_month:300,max_file_size_mb:100},'pro-annual':{batch_images_per_task:30,batch_images_per_month:300,saved_presets:10,size_report_images_per_month:300,max_file_size_mb:100},studio:{batch_images_per_task:100,batch_images_per_month:1000,saved_presets:50,size_report_images_per_month:1000,max_file_size_mb:200},'studio-annual':{batch_images_per_task:100,batch_images_per_month:1000,saved_presets:50,size_report_images_per_month:1000,max_file_size_mb:200}};
const planDetails=()=>Object.fromEntries(Object.entries(PLAN_LIMITS).map(([tier,limits])=>[tier,{limits}]));
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const cookie=(name,val,age)=>`__Host-${name}=${val}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const token=(request,name)=>request.headers.get('Cookie')?.split(';').map(c=>c.trim()).find(c=>c.startsWith(`__Host-${name}=`))?.split('=')[1];
export const priceFor=(env,tier)=>tier==='pro'?env.STRIPE_MONTHLY_PRICE:tier==='pro-annual'?env.STRIPE_ANNUAL_PRICE:tier==='studio'?env.STRIPE_STUDIO_MONTHLY_PRICE:tier==='studio-annual'?env.STRIPE_STUDIO_ANNUAL_PRICE:null;
export function stripeKey(env){const test=env.SHIPSITE_ENVIRONMENT==='preview',key=test?env.PAYMENT_TEST_SECRET_KEY:env.PAYMENT_SECRET_KEY;return (test?/^(sk|rk)_test_/:/^(sk|rk)_live_/).test(key||'')?key:null;}
export async function stripe(env,path,form,idempotency){const key=stripeKey(env);if(!key)throw Error('Missing Stripe configuration');const headers={Authorization:`Bearer ${key}`};if(idempotency)headers['Idempotency-Key']=idempotency;const r=await fetch('https://api.stripe.com/v1/'+path,{headers,...(form?{method:'POST',body:new URLSearchParams(form)}:{})});if(!r.ok)throw Error('Stripe request failed: '+r.status+' '+(await r.text()).slice(0,300));return r.json();}
async function buyer(request,env){const t=token(request,'buyer');if(!t||!/^[a-f0-9]{64}$/.test(t))return null;const row=await env.DB.prepare("SELECT account_id FROM sessions WHERE token_hash=? AND kind='buyer' AND expires_at>?").bind(await hash(t),seconds()).first();return row?.account_id||null;}
async function identity(request,env){return await account(request,env)||await buyer(request,env);}
async function planFor(env,id,now){if(!id)return null;return env.DB.prepare('SELECT * FROM plans WHERE account_id=? AND paid_until>? AND status IN (\'active\',\'trialing\',\'past_due\')').bind(id,now).first();}
function page(title,text,status=200){return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${title} | Increase Image Size</title></head><body><main><h1>${title}</h1><p>${text}</p><p><a href="/">Return to the image tool</a> · <a href="/pricing/">View pricing</a></p></main></body></html>`,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});}
async function verifyStripe(request,secret){const signature=request.headers.get('Stripe-Signature')||'',parts=Object.fromEntries(signature.split(',').map(x=>x.split('=')));const timestamp=Number(parts.t),expected=parts.v1;if(!timestamp||!expected||Math.abs(seconds()-timestamp)>300)return null;const raw=await request.text();const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);const actual=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`${timestamp}.${raw}`)));if(actual.length!==expected.length)return null;let diff=0;for(let i=0;i<actual.length;i++)diff|=actual.charCodeAt(i)^expected.charCodeAt(i);return diff===0?JSON.parse(raw):null;}
// Shared fulfillment for the site's verified /api/pay/webhook and the platform
// relay's fulfill hook (lib/shipsite-relay.mjs): an ALREADY VERIFIED Stripe
// event in, entitlement rows out. No signature or relay-secret check happens
// here. Dedupes by Stripe event id in payment_events across both entry points
// and by the orders row's unique provider_event (business effect); the claim is
// released when the apply fails, so the provider's retry can run it again.
// Returns true only after the DB writes commit; throws on failure.
export async function fulfillStripeEvent(event,env){if(!event||typeof event.id!=='string'||!event.id)return false;const claimed=await env.DB.prepare('INSERT INTO payment_events(event_id,event_type) VALUES(?,?) ON CONFLICT(event_id) DO NOTHING RETURNING event_id').bind(event.id,event.type).first();if(!claimed)return true;try{await applyStripeEvent(env,event);return true;}catch(e){await env.DB.prepare('DELETE FROM payment_events WHERE event_id=?').bind(event.id).run();throw e;}}
async function applyStripeEvent(env,event){const object=event.data.object;let subscriptionId=object.subscription||object.id,customer=object.customer;if(!subscriptionId||!customer)return;const sub=await stripe(env,'subscriptions/'+subscriptionId);const orderId=sub.metadata?.order_id||object.metadata?.order_id||object.client_reference_id;const order=orderId?await env.DB.prepare('SELECT * FROM orders WHERE id=?').bind(orderId).first():await env.DB.prepare('SELECT * FROM orders WHERE provider_subscription=? OR provider_session=?').bind(subscriptionId,object.id).first();if(!order?.account_id)throw Error('Unknown order');const item=sub.items?.data?.[0],price=item?.price;if(!price||price.id!==priceFor(env,order.tier)||price.currency!=='usd')throw Error('Unexpected price');const paidUntil=item.current_period_end||sub.current_period_end||seconds(),active=['active','trialing','past_due'].includes(sub.status);const version=event.created;await env.DB.batch([env.DB.prepare('UPDATE orders SET status=?,provider_customer=?,provider_subscription=? WHERE id=?').bind(active?'complete':sub.status,customer,subscriptionId,order.id),env.DB.prepare(`INSERT INTO plans(account_id,tier,provider_customer,provider_subscription,status,anchor_at,paid_until,cancel_at_end,version) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET tier=excluded.tier,provider_customer=excluded.provider_customer,provider_subscription=excluded.provider_subscription,status=excluded.status,anchor_at=excluded.anchor_at,paid_until=excluded.paid_until,cancel_at_end=excluded.cancel_at_end,version=excluded.version WHERE excluded.version>plans.version`).bind(order.account_id,order.tier,customer,subscriptionId,sub.status,item.current_period_start||sub.start_date||seconds(),paidUntil,sub.cancel_at_period_end?1:0,version),env.DB.prepare("INSERT INTO orders(id,kind,account_id,tier,status,provider_customer,provider_subscription,provider_event,created_at) VALUES(?,'event',?,?,'complete',?,?,?,?)").bind(crypto.randomUUID(),order.account_id,order.tier,customer,subscriptionId,event.id,seconds())]);}
export async function payment(request,env){const u=new URL(request.url),now=seconds(),p=u.pathname;const fail=(code,status,text)=>request.headers.get('accept')?.includes('text/html')?page('Billing',text,status):json({error:code},status);
 if(p==='/api/pay/status')return json({keysBound:!!stripeKey(env),mode:env.SHIPSITE_ENVIRONMENT==='preview'?'test':'live',project:env.SHIPSITE_PROJECT_ID||null,products:['pro','pro-annual','studio','studio-annual'].map(t=>priceFor(env,t)).filter(Boolean)});
 if(p==='/api/pay/webhook'){if(request.method!=='POST')return json({error:'method_not_allowed'},405);const secret=env.SHIPSITE_ENVIRONMENT==='preview'?env.PAYMENT_TEST_WEBHOOK_SECRET:env.PAYMENT_WEBHOOK_SECRET;
  // Never let an unauthenticated event reach a retryable configuration error.
  // With no endpoint secret, authenticity cannot be established either.
  if(!secret)return json({error:'invalid_signature'},400);
  let event;try{event=await verifyStripe(request,secret)}catch{return json({error:'invalid_event'},400)}if(!event)return json({error:'invalid_signature'},400);
  if(!stripeKey(env))return json({error:'payment_not_connected'},503);
  if(!event.id||!['checkout.session.completed','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','invoice.payment_failed'].includes(event.type))return json({error:'invalid_event'},400);
  // Production has duplicate enabled webhook endpoints, so the same event is
  // delivered more than once. Claim the event id first: a duplicate or a
  // Stripe replay answers 204 without applying twice. If the apply itself
  // fails, the claim is released so the retry can run fulfill again.
  // fulfillStripeEvent claims the event id itself (shared with the relay path),
  // so the same Stripe event delivered to both endpoints applies exactly once.
  try{const applied=await fulfillStripeEvent(event,env);if(!applied)return json({error:'fulfillment_failed'},503);return new Response(null,{status:204});}catch(e){console.error('webhook_fulfill_failed:'+event.type+':'+(e&&e.message||e));return json({error:'retry_later'},503);}}
 if(request.method!=='GET')return json({error:'method_not_allowed'},405);
 if(p==='/api/pay/plan'){const id=await identity(request,env),plan=await planFor(env,id,now),tier=plan?.tier||'free',limits=PLAN_LIMITS[tier]||PLAN_LIMITS.free;if(!plan)return json({paid:false,plan:'free',tier:'free',limits,plans:planDetails(),...limits,remaining:0,resets_at:null});const count=await env.DB.prepare('SELECT COUNT(*) AS n FROM report_claims WHERE account_id=? AND window_end>?').bind(id,now).first();return json({paid:true,plan:tier,tier,limits,plans:planDetails(),...limits,remaining:Math.max(0,(limits.size_report_images_per_month||0)-Number(count?.n||0)),resets_at:new Date((plan.paid_until)*1000).toISOString()});}
 if(p==='/api/pay/checkout'){
  const tier=u.searchParams.get('plan')||u.searchParams.get('tier');if(!['pro','pro-annual','studio','studio-annual'].includes(tier))return fail('invalid_tier',400,'That plan is not available. Choose a plan on the pricing page.');
  if(request.headers.get('Sec-Fetch-Site')==='cross-site'&&request.headers.get('Sec-Fetch-Mode')!=='navigate')return json({error:'invalid_origin'},403);
  // Funnel landing params (measurement contract, owner-accounts.md): each
  // kept only when short and plain, attached to the order and the checkout
  // session so the purchase webhook can carry them through.
  const q=k=>{const v=u.searchParams.get(k);return v&&/^[a-z0-9][a-z0-9_.-]{0,39}$/i.test(v)?v:null;};
  const sfr=/^[a-f0-9]{16}$/.test(u.searchParams.get('sfr')||'')?u.searchParams.get('sfr'):null;
  const offer=q('offer'),variant=/^(?:[a-z0-9][a-z0-9_.-]{0,39}|[a-z][a-z0-9_]{2,15}:[a-z][a-z0-9_]{0,7}(?:,[a-z][a-z0-9_]{2,15}:[a-z][a-z0-9_]{0,7})*)$/i.test(u.searchParams.get('variant')||'')?u.searchParams.get('variant'):null;
  const momentRaw=u.searchParams.get('moment');const moment=['wait','limit','result','export','return','page'].includes(momentRaw||'')?momentRaw:null;
  const probe=request.headers.has('x-shipsite-probe')||u.searchParams.get('probe')==='1';
  const test=env.SHIPSITE_ENVIRONMENT==='preview';
  const landing={shipsite_plan:tier,...(probe?{shipsite_probe:'1'}:{}),...(sfr?{shipsite_ref:sfr}:{}),...(offer?{shipsite_offer:offer}:{}),...(variant?{shipsite_variant:variant}:{}),...(moment?{shipsite_moment:moment}:{})};
  const event=async (name,extra={})=>{
    try{await env.DB.prepare("INSERT INTO shipsite_events(id,name,path,props,occurred_at) VALUES(?,?,?,?,?)").bind('evs_'+hex(crypto.getRandomValues(new Uint8Array(8))),name,'/api/pay/checkout',JSON.stringify({plan:tier,plan_id:tier,offer_id:offer,variant,moment,ref:sfr,environment:env.SHIPSITE_ENVIRONMENT,...(probe?{probe:1}:{}),...(test?{test:true}:{}),...extra}),new Date().toISOString()).run();}catch{console.error('checkout_event_write_failed:'+name);}
  };
  const failure=async (code,status,message)=>{
    // Recorded first: every error a buy click meets is a row, whatever happens next.
    await event('checkout_failed',{reason:code});
    // A visitor's browser is never left on a raw JSON answer: send them back to the
    // pricing page, where the retry lives, with the reason on the URL. An API probe
    // (an Accept without text/html) still gets the JSON body and its real status.
    if(String(request.headers.get('accept')||'').includes('text/html'))return jump('/pricing/?checkout=failed&reason='+encodeURIComponent(code));
    return fail(code,status,message);};
  const handoff=async (url,reused=false)=>{
    // The destination comes only from the authenticated Stripe API (including
    // for reused sessions), not from query parameters or an incoming header.
    const destination=typeof url==='string'?new URL(url):null;
    if(!destination||destination.protocol!=='https:'||destination.username||destination.password)throw Error('Invalid hosted checkout URL');
    // A redirect is observable here; rendering Stripe's cross-origin page is not.
    await event('checkout_started',{handoff:'redirect',reused});
    return jump(url);
  };
  try{
  // Every buy that reaches the checkout route is recorded, before anything can
  // send it away again: open, then the sign-in it needs, the handoff or the error.
  const id=await account(request,env);await event('checkout_open',{signed_in:Boolean(id)});if(!id){
    await event('checkout_sign_in_required');
    if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET)return failure('google_not_connected',503,'Google sign-in is unavailable. Please try again later.');
    const resume=new URLSearchParams({plan:tier,...(probe?{probe:'1'}:{}),...(sfr?{sfr}:{}),...(offer?{offer}:{}),...(variant?{variant}:{}),...(moment?{moment}:{})});
    return jump('/api/auth/google/start?next='+encodeURIComponent('/api/pay/checkout?'+resume));
  }
  if(!stripeKey(env)||!priceFor(env,tier))return failure('payment_not_connected',503,'Checkout is unavailable. Please try again later.');
  const plan=await planFor(env,id,now);if(plan)return failure('already_subscribed',409,'Your subscription is already active.');
  const old=await env.DB.prepare("SELECT * FROM orders WHERE account_id=? AND kind='checkout' AND expires_at>? AND status='open' ORDER BY created_at DESC LIMIT 1").bind(id,now).first();if(old?.provider_session){const s=await stripe(env,'checkout/sessions/'+old.provider_session);if(s.status==='open'&&old.tier===tier&&['shipsite_ref','shipsite_offer','shipsite_variant','shipsite_moment','shipsite_probe'].every(k=>(s.metadata?.[k]||null)===(landing[k]||null)))return await handoff(s.url,true);
   // Probes must not expire a customer's open checkout, or reuse it.
   if(Boolean(s.metadata?.shipsite_probe)!==probe){/* Different traffic class: leave it alone. */}else{if(s.status==='open')await stripe(env,'checkout/sessions/'+s.id+'/expire',{});await env.DB.prepare('UPDATE orders SET status=? WHERE id=?').bind(s.status==='open'?'expired':s.status,old.id).run();}} 
  const order=crypto.randomUUID();await env.DB.prepare("INSERT INTO orders(id,kind,account_id,tier,status,created_at,expires_at) VALUES(?,'checkout',?,?,'pending',?,?)").bind(order,id,tier,now,now+86400).run();const existing=await env.DB.prepare('SELECT provider_customer FROM plans WHERE account_id=?').bind(id).first();
  const s=await stripe(env,'checkout/sessions',{mode:'subscription','managed_payments[enabled]':'false','line_items[0][price]':priceFor(env,tier),'line_items[0][quantity]':'1',client_reference_id:order,'metadata[order_id]':order,'metadata[shipsite_project_id]':env.SHIPSITE_PROJECT_ID,'metadata[shipsite_tier_id]':tier,...Object.fromEntries(Object.entries(landing).map(([k,v])=>['metadata['+k+']',v])),'subscription_data[metadata][order_id]':order,'subscription_data[metadata][shipsite_project_id]':env.SHIPSITE_PROJECT_ID,'subscription_data[metadata][shipsite_tier_id]':tier,...Object.fromEntries(Object.entries(landing).map(([k,v])=>['subscription_data[metadata]['+k+']',v])),...(existing?.provider_customer?{customer:existing.provider_customer}:{}),success_url:u.origin+'/api/pay/return?session_id={CHECKOUT_SESSION_ID}',cancel_url:u.origin+'/pricing/'},order);await env.DB.prepare("UPDATE orders SET status='open',provider_session=?,expires_at=? WHERE id=?").bind(s.id,s.expires_at,order).run();
  return await handoff(s.url);
  }catch{return failure('payment_unavailable',502,'Stripe could not open checkout. Please try again.');}}

 if(p==='/api/pay/return'){const sid=u.searchParams.get('session_id');if(!sid)return request.headers.get('accept')?.includes('text/html')?page('Checkout status','We could not identify that checkout. Sign in to view your plan.'):json({status:'unknown'});const id=await account(request,env);let order=await env.DB.prepare('SELECT * FROM orders WHERE provider_session=?').bind(sid).first();if(!order||order.account_id!==id)return request.headers.get('accept')?.includes('text/html')?page('Checkout status','Sign in with the account used for checkout to view your plan.'):json({status:'unknown'});const plan=await planFor(env,id,now);const r=request.headers.get('accept')?.includes('text/html')?page(plan?'Pro is active':'Checkout received',plan?'Your Pro plan is active. Return to the tool to save settings and create reports.':'Your payment is being confirmed. Return to the tool and refresh your plan shortly.'):json({status:plan?'active':'pending'});if(plan){const t=hex(crypto.getRandomValues(new Uint8Array(32)));await env.DB.prepare("INSERT INTO sessions(token_hash,account_id,kind,expires_at) VALUES(?,?,'buyer',?)").bind(await hash(t),id,now+2592000).run();r.headers.append('Set-Cookie',cookie('buyer',t,2592000));}return r;}
 if(p==='/api/pay/portal'){if(request.headers.get('Sec-Fetch-Site')==='cross-site'&&request.headers.get('Sec-Fetch-Mode')!=='navigate')return json({error:'invalid_origin'},403);let id=await account(request,env);if(!id){if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET)return fail('google_not_connected',503,'Google sign-in is unavailable. Please try again later.');return jump('/api/auth/google/start?next='+encodeURIComponent('/api/pay/portal'));}const row=await env.DB.prepare('SELECT provider_customer FROM plans WHERE account_id=?').bind(id).first();if(!row)return fail('buyer_not_found',404,'No subscription was found for this account.');if(!stripeKey(env))return fail('payment_not_connected',503,'Subscription management is unavailable.');try{const s=await stripe(env,'billing_portal/sessions',{customer:row.provider_customer,return_url:u.origin+'/pricing/'});return jump(s.url);}catch(e){console.error('portal_failed:'+(e&&e.message||e));return fail('payment_unavailable',502,'Stripe could not open subscription management.');}}
 return json({error:'not_found'},404);
}
