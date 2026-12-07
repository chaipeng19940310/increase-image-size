"use client";

// The site's own header and footer. The page (a server component) reads
// lib/site-config.ts and hands the nav, footer groups and brand down as props;
// this file never imports site-config itself.

import { useState } from "react";
import { AccountArea } from "@/components/AccountArea";
import type { EnglishUiStrings } from "@/lib/ui-strings";

export type NavLink = { label: string; href: string };
export type FooterGroup = { title: string; links: NavLink[] };

type HeaderProps = {
  nav: NavLink[];
  brandName: string;
  brandLogo: string | null;
  current?: string;
  labels: EnglishUiStrings["chrome"];
};

function ariaCurrent(href: string, current?: string): "page" | undefined {
  if (!current) return undefined;
  const a = href.replace(/\/+$/, "") || "/";
  const b = current.replace(/\/+$/, "") || "/";
  return a === b ? "page" : undefined;
}

export function SiteHeader({ nav, brandName, brandLogo, current, labels }: HeaderProps) {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="site-header__bar ss-container" data-open={open ? "" : undefined}>
        <a href="/" className="site-brand" aria-label={labels.home}>
          {brandLogo ? (
            <img src={brandLogo} alt="" width={28} height={28} />
          ) : (
            <span className="site-brand__mark" aria-hidden="true">
              ⇱
            </span>
          )}
          <span className="site-brand__name">{brandName}</span>
        </a>
        <nav className="site-nav" aria-label="Main">
          {nav.map((link) => (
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
          onClick={() => setOpen((value) => !value)}
        >
          {open ? labels.closeMenu : labels.openMenu}
        </button>
      </div>
      {open ? (
        <nav id="site-phone-menu" className="site-phone-menu" aria-label="Main menu">
          {nav.map((link) => (
            <a key={link.href} href={link.href} aria-current={ariaCurrent(link.href, current)}>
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
  groups: FooterGroup[];
  note: string | null;
  brandName: string;
};

export function SiteFooter({ groups, note, brandName }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="ss-container">
        <div className="site-footer__groups">
          {groups.map((group) => (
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
          {note ? <p>{note}</p> : null}
          <p>
            © {new Date().getFullYear()} {brandName}. Your pictures never leave your device.
          </p>
        </div>
      </div>
    </footer>
  );
}
