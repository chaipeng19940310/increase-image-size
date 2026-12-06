import {updatedLabel} from '@/lib/ui-strings';
import {renderCopy} from './renderCopy';
import type {NativeRouteProps} from './registry';
import {Container,Section,Closing,Points} from '../Layout';
import {SiteHeader,SiteFooter} from '../site/SiteChrome';
import ImageTool from './ImageTool';
import {imageWords,navigationWords} from '@/lib/ui-strings';
export default function HomePage({config,route,content}:NativeRouteProps){return <><SiteHeader config={config} currentPath={route.path}/><main id="main"><Container><div className="intro"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></div><ImageTool t={imageWords}/>{content.sections.map((s,i)=>i===content.sections.length-1?<div key={s.id}>{!!content.faq?.length&&<Section title={navigationWords.faq}>{content.faq.map(f=><details key={f.question}><summary>{f.question}</summary><p>{renderCopy(f.answer)}</p></details>)}</Section>}<Closing id={s.id} title={s.title} line={renderCopy(s.body)} action={<a className="button" href="#tool">{imageWords.start}</a>}/></div>:<Section key={s.id} id={s.id} title={s.title} lead={renderCopy(s.body)}><Points ordered={!!s.steps} items={(s.steps??s.items??[]).map(x=>({title:x.title,text:renderCopy(x.body)}))}/></Section>)}<p><time itemProp="dateModified" dateTime="2026-12-06">{updatedLabel}</time></p></Container></main><SiteFooter config={config}/></>}
