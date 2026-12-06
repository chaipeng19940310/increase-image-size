import {renderCopy} from './renderCopy';
import type {NativeRouteProps} from './registry';
import {SiteHeader,SiteFooter} from '../site/SiteChrome';
import {Container,Section} from '../Layout';
import ImageTool from './ImageTool';
import {imageWords,launchWords} from '@/lib/ui-strings';
export default function HomePage({config,route,content}:NativeRouteProps){return <><SiteHeader config={config} currentPath={route.path}/><main id="main"><Container><div className="intro"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></div><ImageTool t={imageWords}/>{content.sections.map(s=><Section key={s.id} id={s.id} title={s.title} ><p>{renderCopy(s.body)}</p><div className="readingPoints">{(s.steps??s.items)?.map(point=><article key={point.title}><h3>{point.title}</h3><p>{renderCopy(point.body)}</p></article>)}</div></Section>)}{content.faq?.map(f=><details key={f.question}><summary>{f.question}</summary><p>{renderCopy(f.answer)}</p></details>)}<a href="#tool" className="button">{imageWords.start}</a><p><time itemProp="dateModified" dateTime="2026-12-05">{launchWords.updated}</time></p></Container></main><SiteFooter config={config}/></>}
