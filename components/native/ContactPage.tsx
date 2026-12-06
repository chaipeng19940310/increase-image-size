import type {NativeRouteProps} from './registry';
import {SiteHeader,SiteFooter} from '../site/SiteChrome';
import {Container,Section} from '../Layout';
import {renderCopy} from './renderCopy';
import ContactForm from './ContactForm';
export default function ContactPage({config,route,content}:NativeRouteProps){return <><SiteHeader config={config} currentPath={route.path}/><main className="inner contact" id="main"><Container><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p><div className="support"><ContactForm/><aside>{content.sections.map(s=><Section id={s.id} key={s.id} title={s.title}><p>{renderCopy(s.body)}</p>{s.items?.map(i=><div key={i.title}><h3>{i.title}</h3><p>{renderCopy(i.body)}</p></div>)}</Section>)}</aside></div>{content.ctas.filter(a=>a.action!=="checkout").map(a=><a href={a.href} key={a.href}>{a.label}</a>)}{content.faq?.map(f=><details key={f.question}><summary>{f.question}</summary><p>{renderCopy(f.answer)}</p></details>)}</Container></main><SiteFooter config={config}/></>}
