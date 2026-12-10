"use client";

// The site's own header and footer. The page (a server component) reads
// lib/site-config.ts and hands the whole site config down as props; this file
// never imports site-config itself.

import { useState } from "react";
import { usePathname } from "next/navigation";
import { AccountArea } from "@/components/AccountArea";
import type { SiteConfig } from "@/lib/site-config";

export type NavLink = { label: string; href: string };
export type FooterGroup = { title: string; links: NavLink[] };
export type ChromeLabels = { skip?: string; openMenu: string; closeMenu: string; home: string };

type HeaderProps = {
  config: SiteConfig;
  /** The chrome's words come from the server page (uiStringsFor there); a
   * client component here keeps lib/ui-strings out of the client bundle. */
  chrome: ChromeLabels;
  /** Optional: pages that know their own path may pass it; otherwise the
   * header reads the pathname itself so aria-current never needs a prop. */
  currentPath?: string;
};

function ariaCurrent(href: string, current?: string): "page" | undefined {
  if (!current) return undefined;
  const a = href.replace(/\/+$/, "") || "/";
  const b = current.replace(/\/+$/, "") || "/";
  return a === b ? "page" : undefined;
}

export function SiteHeader({ config, chrome: labels, currentPath }: HeaderProps) {
  const pathname = usePathname();
  const current = currentPath ?? pathname ?? undefined;
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="site-header__bar ss-container" data-open={open ? "" : undefined}>
        <a href="/" className="site-brand" aria-label={labels.home}>
          {config.brandLogo ? (
            <img src={config.brandLogo} alt="" className="brand-logo" width={28} height={28} />
          ) : (
            <span className="site-brand__mark" aria-hidden="true">
              ⇱
            </span>
          )}
          <span className="site-brand__name">{config.brandName}</span>
        </a>
        <nav className="site-nav" aria-label="Main">
          {config.nav.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-current={ariaCurrent(link.href, current)}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="site-header__end">
          <AccountArea />
        </div>
        <button
          type="button"
          className="site-menu-btn"
          aria-expanded={open}
          aria-controls="site-phone-menu"
          aria-label={open ? labels.closeMenu : labels.openMenu}
          onClick={() => setOpen((value) => !value)}
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
            {open ? (
              <>
                <line x1="4" y1="4" x2="16" y2="16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <line x1="16" y1="4" x2="4" y2="16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </>
            ) : (
              <>
                <line x1="3" y1="5" x2="17" y2="5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <line x1="3" y1="10" x2="17" y2="10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <line x1="3" y1="15" x2="17" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </>
            )}
          </svg>
        </button>
      </div>
      {open ? (
        <nav id="site-phone-menu" className="site-phone-menu site-phone-menu--open" aria-label="Main menu">
          {config.nav.map((link) => (
            <a key={link.href} href={link.href} aria-current={ariaCurrent(link.href, current)} onClick={() => setOpen(false)}>
              {link.label}
            </a>
          ))}
          <AccountArea layout="list" />
        </nav>
      ) : null}
    </header>
  );
}

type FooterProps = {
  config: SiteConfig;
};

export function SiteFooter({ config }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="ss-container">
        <div className="site-footer__groups">
          {(config.footerGroups ?? []).map((group) => (
            <div key={group.title} className="site-footer__group">
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="site-footer__small">
          {config.footerNote ? <p>{config.footerNote}</p> : null}
          <p>
            © {new Date().getFullYear()} {config.brandName}. Your pictures never leave your device.
          </p>
        </div>
      </div>
    </footer>
  );
}
