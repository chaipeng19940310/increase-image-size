"use client";

import { usePathname } from "next/navigation";
import { Header, Footer } from "@/components/Layout";
import { AccountArea } from "@/components/AccountArea";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";

const FALLBACK_NAV = [
  { label: "Pricing", href: "/pricing/" },
  { label: "About", href: "/about/" },
  { label: "Contact", href: "/contact/" },
];

const FALLBACK_GUIDES = [
  { label: "Increase the resolution of an image", href: "/increase-resolution-of-image/" },
  { label: "How to make images bigger", href: "/how-to-make-images-bigger/" },
];

function normalized(path: string): string {
  return path.replace(/\/+$/, "") || "/";
}

/** The site's header row: brand, the top links, one Guides menu, the account area. */
export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const pathname = usePathname();
  const active = currentPath ?? pathname ?? "/";
  const t = uiStringsFor(config.language);
  const nav = config.nav?.length ? config.nav : FALLBACK_NAV;
  const guides = config.navGroups?.find((g) => g.label === t.guidesMenu) ?? config.navGroups?.[0];
  return (
    <Header
      brand={
        <a className="ss-brand" href="/" aria-label="Increase Image Size — home">
          {config.brandLogo ? (
            <img className="brand-logo" src={config.brandLogo} alt="" width={20} height={20} />
          ) : (
            <span className="ss-brand-mark" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 14V8m0 6h6M14 2v6m0-6H8" />
              </svg>
            </span>
          )}
          <span className="ss-brand-name">Increase Image Size</span>
        </a>
      }
      links={nav.map((l) => {
        const isCurrent = normalized(l.href) === normalized(active);
        return (
          <a key={l.href} href={l.href} aria-current={isCurrent ? "page" : undefined}>
            {l.label}
          </a>
        );
      })}
      group={
        guides && guides.items.length
          ? { label: guides.label, links: guides.items.map((l) => navLink(l.href, l.label, active)) }
          : undefined
      }
      actions={<AccountArea />}
      menuLabel={t.menuOpen}
    />
  );
}

function navLink(href: string, label: string, active?: string) {
  const isCurrent = active !== undefined && normalized(href) === normalized(active);
  return (
    <a key={href} href={href} aria-current={isCurrent ? "page" : undefined}>
      {label}
    </a>
  );
}

/** The site's footer: one column per link group, then the small print. */
export function SiteFooter({ config }: { config: SiteConfig }) {
  const t = uiStringsFor(config.language);
  const groups =
    config.footerGroups && config.footerGroups.length
      ? config.footerGroups
      : [
          { title: "Product", links: [{ label: "Image size tool", href: "/" }, { label: "Pricing", href: "/pricing/" }] },
          { title: t.guidesMenu, links: FALLBACK_GUIDES },
          {
            title: "Legal",
            links: [
              { label: "Privacy", href: "/privacy/" },
              { label: "Terms", href: "/terms/" },
              { label: "Cookies", href: "/cookies/" },
              { label: "Refunds", href: "/refund/" },
            ],
          },
        ];
  return (
    <Footer
      smallprint={
        <span>
          {config.footerNote ? `${config.footerNote} · ` : ""}
          © {new Date().getFullYear()} Increase Image Size
        </span>
      }
    >
      {groups.map((group) => (
        <div key={group.title} className="ss-footer-col">
          <h4 className="ss-footer-title">{group.title}</h4>
          <nav aria-label={group.title}>
            {group.links.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      ))}
    </Footer>
  );
}
