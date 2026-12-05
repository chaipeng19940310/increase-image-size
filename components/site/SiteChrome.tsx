'use client';
import {usePathname} from 'next/navigation';
import type {SiteConfig} from '@/lib/site-config';
import {chromeWords as w} from '@/lib/ui-strings';
export function SiteHeader({config}:{config:SiteConfig,currentPath:string}){const currentPath=usePathname();const links=config.nav.map(n=><a key={n.href} href={n.href} aria-current={currentPath===n.href?'page':undefined}>{n.label}</a>);return <header><a className="skip" href="#main">{w.skip}</a><div className="bar"><a className="brand" href="/"><img src={config.brandLogo ?? undefined} width="32" height="32" alt=""/>{w.brand}</a><nav className="desktop">{links}</nav><details className="phoneMenu"><summary>{w.menu}</summary><nav>{links}</nav></details></div></header>}
export function SiteFooter({config}:{config:SiteConfig}){return <footer><div className="footerGrid"><div><strong>{w.brand}</strong><p>{config.footerNote}</p><p className="siteCredit">Made with <a href="https://shipsite.ai" rel="noopener">ShipSite.ai</a></p></div>{(config.footerGroups ?? []).map(g=><div key={g.title}><h2>{g.title}</h2>{g.links.map(n=><a href={n.href} key={n.href}>{n.label}</a>)}</div>)}</div></footer>}
