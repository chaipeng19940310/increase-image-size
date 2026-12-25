"use client";

import { useEffect, useState } from "react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { AccountArea } from "@/components/AccountArea";
import AnalyticsConsent from "@/components/site/AnalyticsConsent";
import { SiteEvents } from "@/components/SiteEvents";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

function normalize(path: string): string {
  const trimmed = (path || "/").trim();
  const withLeading = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const withoutTrailing = withLeading.replace(/\/+$/, "");
  return withoutTrailing || "/";
}

function BrandMark() {
  return (
    <svg
      className="site-brand-mark"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2.5" y="6.5" width="10" height="10" rx="1.6" />
      <path d="M9 3.5h9.5A2 2 0 0 1 20.5 5.5V15" />
      <path d="M13.5 12.5 18 17l4.5-4.5" transform="translate(-2 -3)" />
    </svg>
  );
}

type ChromeProps = { config: SiteConfig; path?: string; currentPath?: string };

/**
 * The owner's connected analytics, rendered by the site's own code from the
 * public ids in lib/site-config.json (the Worker and the build never add a
 * tag of their own). Kept in the header so every page carries it early.
 */
type AnalyticsConfig = {
  ga4?: { id?: string };
  gtm?: { id?: string };
  plausible?: { domain?: string; src?: string };
  cloudflare?: { token?: string };
  clarity?: { id?: string };
};

/**
 * The cookieless tags (Plausible, the Cloudflare beacon) store nothing, so they
 * load for every visitor; Google Analytics and Clarity store cookies and load
 * only after the visitor allows them in AnalyticsConsent. Every tag is created
 * with the DOM API here, once per page.
 */
function AnalyticsTags({ config }: { config: SiteConfig }) {
  const tags = (config as unknown as { analyticsTags?: AnalyticsConfig | null }).analyticsTags;

  useEffect(() => {
    if (!tags) return;
    const add = (attrs: Record<string, string>) => {
      const src = attrs.src;
      if (src && document.head.querySelector(`script[src="${src}"]`)) return;
      const script = document.createElement("script");
      script.async = true;
      for (const [key, value] of Object.entries(attrs)) {
        if (key === "src") script.src = value;
        else script.setAttribute(key, value);
      }
      document.head.appendChild(script);
    };

    const gtm = tags.gtm?.id?.trim();
    if (gtm) {
      const win = window as Window & { dataLayer?: unknown[] };
      win.dataLayer = win.dataLayer || [];
      win.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      add({ src: `https://www.googletagmanager.com/gtm.js?id=${gtm}` });
    }

    const plausibleDomain = tags.plausible?.domain?.trim();
    const plausibleSrc = tags.plausible?.src?.trim();
    if (plausibleDomain && plausibleSrc) add({ src: plausibleSrc, "data-domain": plausibleDomain });

    const beacon = tags.cloudflare?.token?.trim();
    if (beacon) {
      add({
        src: "https://static.cloudflareinsights.com/beacon.min.js",
        "data-cf-beacon": JSON.stringify({ token: beacon }),
      });
    }
  }, [tags]);

  return null;
}

function BrandLock({ config }: { config: SiteConfig }) {
  if (config.brandLogo) {
    return (
      <img
        className="brand-logo"
        src={config.brandLogo}
        alt=""
        width={30}
        height={30}
        aria-hidden="true"
        data-shipsite-brand-logo
      />
    );
  }
  return <BrandMark />;
}

// A slow third-party script inserted before load can hold the document open.
function AboutTags({ config }: { config: SiteConfig }) {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const ready = () => setLoaded(true);
    if (document.readyState === "complete") ready();
    else window.addEventListener("load", ready, { once: true });
    return () => window.removeEventListener("load", ready);
  }, []);
  if (!loaded) return null;
  return <>
    {config.fontLinks?.map(href => <link key={href} rel="stylesheet" href={href} />)}
    <AnalyticsTags config={config} />
  </>;
}

export function SiteHeader({ config, path, currentPath }: ChromeProps) {
  const [open, setOpen] = useState(false);
  const routerPath = usePathname();
  const current = normalize(currentPath || path || routerPath || "/");
  const t = uiStringsFor(config.language ?? "en");
  const Link = current === "/about" ? "a" : NextLink;
  const nav = config.nav ?? [];

  useEffect(() => {
    setOpen(false);
  }, [path]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="site-header" data-shipsite-header>
      <SiteEvents />
      {current === "/about" ? <AboutTags config={config} /> : <AnalyticsTags config={config} />}
      <a className="skip-link" href="#main">
        {t.skipToContent}
      </a>
      <div className="wrap site-header-inner">
        <Link className="site-brand" href="/" aria-label={`${config.brandName} home`}>
          <BrandLock config={config} />
          <span>{config.brandName}</span>
        </Link>
        <nav className="site-nav" aria-label={t.mainNav}>
          {nav.map((item) => {
            const active = normalize(item.href) === current;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                data-shipsite-nav-link={item.href}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="site-account">
          <AccountArea />
        </div>
        <button
          type="button"
          className="site-menu-button"
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={open ? t.closeMenu : t.openMenu}
          onClick={() => setOpen((value) => !value)}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 18 18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
            focusable="false"
          >
            {open ? <path d="M4 4l10 10M14 4L4 14" /> : <path d="M2.5 5h13M2.5 9h13M2.5 13h13" />}
          </svg>
        </button>
      </div>
      {open ? (
        <div className="site-drawer" id="site-menu">
          <nav aria-label={t.mainMenu}>
            {nav.map((item) => {
              const active = normalize(item.href) === current;
              return (
                <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
                  {item.label}
                </Link>
              );
            })}
            <AccountArea layout="list" />
          </nav>
        </div>
      ) : null}
    </header>
  );
}

export function SiteFooter({ config, path, currentPath }: { config: SiteConfig; path?: string; currentPath?: string }) {
  const Link = normalize(currentPath || path || "/") === "/about" ? "a" : NextLink;
  const groups = config.footerGroups ?? [];
  const t = uiStringsFor(config.language ?? "en");
  const linked = new Set<string>();
  for (const item of config.nav ?? []) linked.add(normalize(item.href));
  for (const group of groups) {
    for (const link of group.links ?? []) linked.add(normalize(link.href));
  }
  const rest = (config.routes ?? [])
    .filter((route) => route.index !== false)
    .filter((route) => !linked.has(normalize(route.path)))
    .filter((route) => route.navLabel)
    .map((route) => ({ label: route.navLabel as string, href: route.path }));

  const consentTags = (config as unknown as {
    analyticsConsent?: { ga4?: string; clarity?: string } | null;
  }).analyticsConsent;

  const year = new Date().getFullYear();

  return (
    <footer className="site-footer" data-shipsite-footer>
      <div className="wrap">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link className="site-brand" href="/">
              <BrandLock config={config} />
              <span>{config.brandName}</span>
            </Link>
            <p>{config.footerNote}</p>
          </div>
          {groups.map((group) => (
            <div className="footer-group" key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {(group.links ?? []).map((link) => (
                  <li key={link.href}>
                    {normalize(link.href) === "/about" ? <a href={link.href}>{link.label}</a> : <Link href={link.href}>{link.label}</Link>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {rest.length ? (
            <div className="footer-group">
              <h2>{t.morePages}</h2>
              <ul>
                {rest.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
        <AnalyticsConsent
          ga4={consentTags?.ga4}
          clarity={consentTags?.clarity}
          policyHref="/cookies/"
          strings={{
            title: t.consentTitle,
            body: t.consentBody,
            allow: t.consentAllow,
            deny: t.consentDeny,
            granted: t.consentGranted,
            off: t.consentOff,
            offState: t.consentOffState,
            policy: t.consentPolicy,
          }}
        />
        <p className="footer-note">
          © {year} {config.brandName}. {t.footerRights} {t.footerLine}
        </p>
      </div>
    </footer>
  );
}
