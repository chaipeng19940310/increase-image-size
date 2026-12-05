'use client';
import {useRef,useState,useEffect} from 'react';
import {encodeImage} from '@/lib/image-engine';
import {formatMessage} from '@/lib/ui-strings';
import {track} from '@/lib/events';
import type {imageWords} from '@/lib/ui-strings';

type Source={img:HTMLImageElement;file:File;url:string;mime:string};
type Pending={file:File;url:string};
type Result=Awaited<ReturnType<typeof encodeImage>>;

// The in-tool sample photo: a U.S. National Park Service photograph, public
// domain (Commons file "Blue Ridge Parkway BLRI9231", category PD US NPS,
// license metadata "Public domain"). Loaded on first use from the site's own
// origin and processed through exactly the path a visitor's upload takes.
// Keep the visible credit under the button in step with this record.
const SAMPLE={
  src:'/images/sample-ridge.jpg',
  width:2560,height:1707,
  title:'Blue Ridge Parkway BLRI9231',
  creator:'U.S. National Park Service',
  license:'public domain',
  page:'https://commons.wikimedia.org/wiki/File:Blue_Ridge_Parkway_BLRI9231.jpg',
  name:'blue-ridge-parkway.jpg',
};

export default function ImageTool({t}:{t:typeof imageWords}){
const [src,S]=useState<Source|null>(null),[out,O]=useState<Result|null>(null),[err,E]=useState(''),[busy,P]=useState(-1),[drag,D]=useState(false),[lock,L]=useState(true),[unit,U]=useState('KB'),[fmt,F]=useState('original'),[webp,W]=useState(false),[v,V]=useState({minimum:'',maximum:'',target:'',width:'',height:''}),[stale,ST]=useState(false);const seq=useRef(0),picker=useRef<HTMLInputElement>(null),result=useRef<HTMLDivElement>(null),busyRef=useRef(-1),lastRun=useRef(''),jobRef=useRef<Promise<Source|null>|null>(null),jobRun=useRef<{start:number;fmt:string;mp:number;url:string;sig:string;outcome:'ok'|'error'|null}|null>(null),startedRef=useRef(false),completeRef=useRef(false),errorRef=useRef(false),[pending,PE]=useState<Pending|null>(null);
function stage(n:number){busyRef.current=n;P(n)}
// Event measurement (owner-accounts.md, Events): every report goes through the
// one helper in lib/events.ts, at the moment the action happens — never on page
// load. attempt is an in-memory id for this page load's task events (no cookie,
// sessionStorage, localStorage or cross-visit identifier): the first task_start
// of the load fires without retry, a later start carries retry:true, and
// task_complete and task_error count once per page-load attempt. tool_job is
// once per job and fires at the visitor's next action (download / adjust /
// re-run / another input) or at pagehide.
const attempt=useRef<string|null>(null);if(attempt.current===null)attempt.current=Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
function taskStart(){const retry=startedRef.current;startedRef.current=true;track('task_start',retry?{attempt_id:attempt.current!,retry:true}:{attempt_id:attempt.current!})}
function taskComplete(ms:number){if(completeRef.current)return;completeRef.current=true;track('task_complete',{attempt_id:attempt.current!,ms})}
function taskError(reason:string){if(errorRef.current)return;errorRef.current=true;track('task_error',{attempt_id:attempt.current!,reason})}
function endJob(next:string,stopped=false){const j=jobRun.current;if(!j)return;const outcome=j.outcome??(stopped?'stopped':null);jobRun.current=null;if(outcome)track('tool_job',{next,outcome,ms:Date.now()-j.start,lane:'device',fmt:j.fmt,megapixels:j.mp})}
useEffect(()=>{const h=()=>{endJob('leave',true)};window.addEventListener('pagehide',h);return()=>window.removeEventListener('pagehide',h)},[]);
useEffect(()=>{W(document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp'))},[]);useEffect(()=>()=>{if(src)URL.revokeObjectURL(src.url)},[src]);useEffect(()=>{if(out)result.current?.scrollIntoView({block:'nearest'});return()=>{if(out)URL.revokeObjectURL(out.url)}},[out]);
const factor=unit==='MB'?1e6:1000,min=+v.minimum*factor,max=+v.maximum*factor,target=+v.target*factor;
// A pick enables Start in the same tick as the change event: the file is
// published as a pending source at once (preview URL, name, size) and decode,
// format check and measurement run in this background job, landing the full
// source in `src` when done. Nothing before enablement waits on the image.
function load(file:File):Promise<Source|null>{const id=++seq.current;S(null);O(null);E('');stage(-1);lastRun.current='';const url=URL.createObjectURL(file);const job=(async()=>{try{const img=new Image();img.src=url;await img.decode();const head=new Uint8Array(await file.slice(0,12).arrayBuffer()),mime=head[0]===255&&head[1]===216?'image/jpeg':head[0]===137&&head[1]===80?'image/png':String.fromCharCode(...head.slice(8))==='WEBP'?'image/webp':'';if(!mime)throw new Error('format');if(id!==seq.current){URL.revokeObjectURL(url);return null}const source={file,img,url,mime};S(source);PE(null);V(old=>({...old,width:String(img.naturalWidth),height:String(img.naturalHeight)}));return source}catch{URL.revokeObjectURL(url);if(id===seq.current){PE(null);E(t.bad);taskError('unsupported_format')}return null}})();jobRef.current=job;PE({file,url});void job.finally(()=>{if(jobRef.current===job)jobRef.current=null});return job}
async function run(source:Source|null){if(!source){if(err){picker.current?.click();return}E(t.required);picker.current?.focus();return}if(busyRef.current>=0)return;const f2=unit==='MB'?1e6:1000,mn=+v.minimum*f2,mx=+v.maximum*f2,tg=+v.target*f2,rw=Math.round(+v.width),rh=Math.round(+v.height),w=rw>0?rw:source.img.naturalWidth,h=rh>0?rh:source.img.naturalHeight,om=fmt==='original'?source.mime:`image/${fmt}`,sg=JSON.stringify([source.url,om,w,h,mn,mx,tg]);// Signature computed here from the effective encode parameters (the render
// closure can be stale right after a load), so the debounced re-run after a
// job finishes sees an unchanged job and skips it instead of encoding twice.
if(sg===lastRun.current&&out){ST(false);return}E('');if([mn,mx,tg].some(n=>n<0)||mx&&mn>mx||tg&&(tg<mn||mx&&tg>mx)){E(t.invalid);O(null);ST(false);return}const id=seq.current;lastRun.current=sg;stage(0);const prev=jobRun.current;if(prev)endJob(source.url!==prev.url?'another':sg!==prev.sig?'adjust':'retry',!prev.outcome);jobRun.current={start:Date.now(),fmt:source.mime.slice(6).toLowerCase(),mp:+((source.img.naturalWidth*source.img.naturalHeight)/1e6).toFixed(1),url:source.url,sig:sg,outcome:null};taskStart();try{const r=await encodeImage(source.img,w,h,om,mn,mx,tg,n=>{if(seq.current===id)stage(n)});if(seq.current===id){O(r);ST(false);if(jobRun.current)jobRun.current.outcome='ok';taskComplete(Date.now()-(jobRun.current?.start??0))}else URL.revokeObjectURL(r.url)}catch{if(seq.current===id){E(t.failed);lastRun.current='';if(jobRun.current)jobRun.current.outcome='error';taskError('encode_failed')}}finally{stage(-1)}}
// The start press. When a fresh pick is still decoding in the background, the
// wait shows at once (progress bar, aria-busy, "Encoding…" label) and the run
// continues the moment the source lands.
async function begin(source:Source|null){if(busyRef.current>=0)return;let s=source;if(!s){const job=jobRef.current;if(job){stage(0);s=await job;stage(-1)}}await run(s)}
// One live re-check: a settings change (or the sample) re-encodes through the
// same processing path as a visitor upload, so the download beside the result
// always saves the exact final decoded blob of the settings on screen. A
// change while busy re-runs with the latest values once the job finishes.
const sig=src?JSON.stringify([src.url,unit,fmt,lock,v.minimum,v.maximum,v.target,v.width,v.height]):'';
useEffect(()=>{if(!sig)return;const h=setTimeout(()=>{if(busyRef.current>=0)return;void run(src)},450);return()=>clearTimeout(h)});
async function sample(){try{const r=await fetch(SAMPLE.src);if(!r.ok)throw new Error('fetch');const source=await load(new File([await r.blob()],SAMPLE.name,{type:'image/jpeg'}));if(source)void run(source)}catch{E(t.bad);taskError('sample_fetch')}}
function save(){const r=out;if(!r)return;endJob('download');track('export',{kind:r.blob.type.slice(6)});const a=document.createElement('a');a.href=r.url;a.download='checked.'+r.blob.type.slice(6);document.body.appendChild(a);a.click();a.remove()}
function field(k:'minimum'|'maximum'|'target'|'width'|'height'){return <label htmlFor={k}>{t[k]}<input id={k} name={k} data-tool-input={k} type="number" value={v[k]} placeholder="—" onChange={e=>{const value=e.target.value;E('');ST(true);V(old=>{const next={...old,[k]:value};if(src&&lock&&+value>0){if(k==='width')next.height=String(Math.max(1,Math.round(+value*src.img.naturalHeight/src.img.naturalWidth)));if(k==='height')next.width=String(Math.max(1,Math.round(+value*src.img.naturalWidth/src.img.naturalHeight)))}return next})}}/></label>}
const n=out?.blob.size??0;return <><section id="tool" data-capability="check-image" data-operation="file-transform" data-tool-id="check-image" data-state={(src&&(busy>=0||stale))||(pending&&!src)?"working":err?"error":out?"success":"idle"} className="tool"><div className={'drop'+(drag?' drag-over':'')} onDragOver={e=>{e.preventDefault();D(true)}} onDragLeave={()=>D(false)} onDrop={e=>{e.preventDefault();D(false);const f=e.dataTransfer.files[0];if(f)void load(f)}}>{src?<><img className="preview" src={src.url} alt={t.source}/><strong>{src.file.name}</strong><small>{src.file.size.toLocaleString()} {t.bytes} · {src.img.naturalWidth} × {src.img.naturalHeight} px · {src.mime.slice(6).toUpperCase()}</small></>:pending?<><img className="preview" src={pending.url} alt={t.source}/><strong>{pending.file.name}</strong><small role="status">{pending.file.size.toLocaleString()} {t.bytes} · {t.loading}</small></>:<><svg aria-hidden="true" viewBox="0 0 60 60" fill="none" stroke="currentColor" strokeWidth="3"><path d="M7 17v34h43M13 9h39v35H13zM14 37l11-12 9 8 7-7 10 12"/><circle cx="40" cy="18" r="3"/></svg><h3>{t.drop}</h3></>}<label className="pick">{src?t.replace:t.pick}<input ref={picker} id="image" name="image" aria-label={t.choose} data-tool-input="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void load(f)}}/></label>{!src&&!pending&&<small>{t.types}</small>}{!src&&err&&<p role="alert" data-state="error" data-tool-state="error" data-tool-output="check-image">{err}</p>}</div><div className="settings"><h2>{t.requirements}</h2><fieldset><div className="row">{field('minimum')}{field('maximum')}<label htmlFor="unit">{t.unit}<select id="unit" name="unit" data-tool-input="unit" value={unit} onChange={e=>{U(e.target.value);ST(true)}}><option>KB</option><option>MB</option></select></label></div><label htmlFor="format">{t.format}<select id="format" name="format" data-tool-input="format" value={fmt} onChange={e=>{F(e.target.value);ST(true)}}><option value="original">{t.original}</option><option value="jpeg">JPEG</option><option value="png">PNG</option>{webp&&<option value="webp">WebP</option>}</select></label>{fmt==='jpeg'&&<small>{t.flatten}</small>}<details open><summary>{t.options}</summary><div className="row">{field('target')}{field('width')}{field('height')}</div><label htmlFor="lock"><input id="lock" name="lock" type="checkbox" checked={lock} onChange={e=>{L(e.target.checked);ST(true)}}/> {t.lock}</label></details></fieldset><button data-jtbd-action="check-image" data-tool-primary="check-image" aria-disabled={(!src&&!pending&&!err)||busy>=0} aria-busy={busy>=0} onClick={()=>void begin(src)}>{busy>=0?t.working:(src||pending)?t.start:err?t.replace:t.need}</button>{busy>=0&&<progress aria-label={t.working} value={busy} max={100}/>}{(busy>=0||stale)&&out&&<p role="status" className="rework" data-tool-state="working">{formatMessage(t.reworking,{fmt:fmt==='original'?(src?.mime??out.blob.type).slice(6).toUpperCase():fmt.toUpperCase()})}</p>}{src&&err&&<p role="alert">{err}</p>}{out&&<div ref={result} className="answer" data-tool-output="check-image" data-state="success" data-tool-state="success"><img src={out.url} alt={t.result}/><div><strong>{n>=min&&(!max||n<=max)&&(!target||n===target)?t.range:t.outside}</strong><p>{n.toLocaleString()} {t.bytes}<br/>{out.width} × {out.height} px · {out.blob.type.slice(6).toUpperCase()}</p>{(['minimum','maximum','target'] as const).filter(k=>v[k]).map(k=><small key={k}>{t[k]}: {(+v[k]*factor).toLocaleString()} {t.bytes} ({n>=+v[k]*factor?'+':''}{(n-+v[k]*factor).toLocaleString()}) </small>)}{(v.width||v.height)&&<small>{formatMessage(t.dimLine,{req:`${(v.width||src?.img.naturalWidth)??out.width} × ${(v.height||src?.img.naturalHeight)??out.height}`,act:`${out.width} × ${out.height}`})}</small>}<small>{formatMessage(t.fmtLine,{req:fmt==='original'?(src?.mime??out.blob.type).slice(6).toUpperCase():fmt.toUpperCase(),act:out.blob.type.slice(6).toUpperCase()})}</small><button type="button" data-tool-download="check-image" disabled={busy>=0||stale} aria-busy={busy>=0||stale} onClick={save}>{t.download}</button></div></div>}</div><div className="sample"><img src={SAMPLE.src} width={SAMPLE.width} height={SAMPLE.height} alt={SAMPLE.title}/><div className="sampleBody"><button type="button" data-shipsite-example="check-image" onClick={()=>void sample()}>{t.sample}</button><small className="credit" data-shipsite-example-credit>{formatMessage(t.sampleCredit,{title:SAMPLE.title,creator:SAMPLE.creator,license:SAMPLE.license})} <a href={SAMPLE.page} rel="noopener">{t.sampleSource}</a></small></div></div></section></>}
