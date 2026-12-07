'use client';
import {usePathname} from 'next/navigation';
import {Fragment} from 'react';
import type {SiteConfig} from '@/lib/site-config';
import {navigationWords as w} from '@/lib/ui-strings';
import {AccountArea} from '@/components/AccountArea';

export function BrandMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 28 28" fill="none">
      <rect x="2" y="2" width="24" height="24" rx="6" stroke="currentColor" strokeWidth="2" />
      <path d="M7 19l5.5-7 4 4.5 2.5-3 2 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15 6.5l3 3-3 3" stroke="#c98a1e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SiteHeader({config, currentPath}: {config: SiteConfig; currentPath?: string}) {
  const hookPath = usePathname();
  const pathname = currentPath ?? hookPath;
  const links = config.nav ?? [];
  return (
    <header className="chrome-band" style={{position: 'relative'}}>
      <a className="skip-link" href="#main">{w.skip}</a>
      <div className="chrome-inner">
        <a className="brand" href="/" aria-label={config.brandName ?? 'Increase Image Size'}>
          {config.brandLogo
            ? <img className="brand-logo" src={config.brandLogo} alt="" />
            : <BrandMark />}
          <span>{config.brandName ?? 'Increase Image Size'}</span>
        </a>
        <nav className="chrome-nav" aria-label={w.nav}>
          {links.map((l) => (
            <a key={l.href} href={l.href} aria-current={pathname === l.href ? 'page' : undefined}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="chrome-actions">
          <a className="chrome-signin" href="/api/auth/google/start" data-shipsite-google-login>
            Sign in
          </a>
          <a className="chrome-pro" href="/pricing/">Go Pro</a>
          <AccountArea />
        </div>
        <details className="chrome-menu">
          <summary className="chrome-menu-btn" aria-label={w.menu}>{w.menu}</summary>
          <div className="chrome-menu-sheet">
            {links.map((l) => (
              <a key={l.href} href={l.href} aria-current={pathname === l.href ? 'page' : undefined}>
                {l.label}
              </a>
            ))}
            <a className="account-item" href="/pricing/">Go Pro</a>
            <a className="account-item" href="/api/auth/google/start" data-shipsite-google-login>
              Sign in
            </a>
            <AccountArea layout="list" />
          </div>
        </details>
      </div>
    </header>
  );
}

export function SiteFooter({config}: {config: SiteConfig}) {
  const groups = config.footerGroups ?? [];
  return (
    <footer className="chrome-foot">
      <div className="chrome-foot-inner">
        <div className="chrome-foot-groups">
          {groups.map((g, i) => (
            <Fragment key={i}>
              <div className="chrome-foot-group">
                <h3>{g.title}</h3>
                {(g.links ?? []).map((l) => (
                  <a key={l.href} href={l.href}>{l.label}</a>
                ))}
              </div>
            </Fragment>
          ))}
        </div>
        {config.footerNote ? <p className="chrome-foot-note">{config.footerNote}</p> : null}
      </div>
    </footer>
  );
}
