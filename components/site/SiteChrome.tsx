'use client';
import {usePathname} from 'next/navigation';
import {AccountArea} from '@/components/AccountArea';
import type {SiteConfig} from '@/lib/site-config';
import {navigationWords as w} from '@/lib/ui-strings';
export function SiteHeader({config}:{config:SiteConfig,currentPath?:string}){const path=usePathname() || '/';const currentPath=path.endsWith('/')?path:path+'/';const links=config.nav.map(n=><a key={n.href} href={n.href} aria-current={currentPath===n.href?'page':undefined}>{n.label}</a>);return <header className="siteHead"><a className="skip" href="#main">{w.skip}</a><a className="brand" href="/"><img src={config.brandLogo||undefined} alt="" width="38" height="38"/>{config.brandName}</a><nav className="deskNav" aria-label={w.nav}>{links}</nav><div className="deskAccount"><AccountArea/></div><details className="phoneNav"><summary>{w.menu}</summary><nav aria-label={w.nav}>{links}<AccountArea layout="list"/></nav></details></header>}
export function SiteFooter({config}:{config:SiteConfig}){return <footer className="siteFoot"><div><strong>{config.brandName}</strong><p>{config.footerNote}</p></div>{config.footerGroups?.map(g=><div key={g.title}><h2>{g.title}</h2>{g.links.map(n=><a key={n.href} href={n.href}>{n.label}</a>)}</div>)}</footer>}
