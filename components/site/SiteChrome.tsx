"use client";
// The site's header and footer: the brand and the short nav row, the Pro entry
// at the right, one drawer on a phone, and footer columns that carry every page
// the site publishes.
//
// The chrome is fed by lib/site-config.json, the site's single record of its
// brand, nav and footer groups: the header paints config.nav as its visible
// strip, config.brandLogo as the brand mark, and the footer paints
// config.footerGroups. aria-current comes from the router (usePathname), so no
// page has to hand the header its own path; a page that wants to force one
// still may pass currentPath (or the older `current`).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Footer, Header } from "@/components/Layout";
import { AccountArea } from "@/components/AccountArea";
import { siteConfig, type SiteConfig } from "@/lib/site-config";

type NavLink = { label: string; href: string };
type Group = { title: string; links: NavLink[] };

/** "/pricing" and "/pricing/" are the same page: the site's routes carry a trailing slash, the router's path may not. */
function normalizePath(path: string): string {
  if (!path) return "/";
  const bare = path.replace(/\/+$/, "");
  return bare === "" ? "/" : bare;
}

function isCurrent(here: string | null | undefined, href: string): boolean {
  if (!here) return false;
  return normalizePath(here) === normalizePath(href);
}

export function SiteHeader({
  config = siteConfig,
  currentPath,
  current,
}: {
  config: SiteConfig;
  currentPath?: string;
  current?: string;
}) {
  const pathname = usePathname();
  const here = pathname ?? currentPath ?? current ?? null;
  const brandName = config.brandName || "Increase Image Size";
  const logo = typeof config.brandLogo === "string" && config.brandLogo ? config.brandLogo : null;

  const links = config.nav.map((link) => (
    <Link key={link.href} href={link.href} prefetch={false} aria-current={isCurrent(here, link.href) ? "page" : undefined}>
      {link.label}
    </Link>
  ));

  return (
    <Header
      brand={
        <Link className="iis-brand" href="/" aria-label={brandName} prefetch={false}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="brand-logo" src={logo} alt="" width={30} height={30} />
          ) : null}
          <span className="iis-brand-name">{brandName}</span>
        </Link>
      }
      links={links}
      actions={<><AccountArea className="iis-account" />
        {/* A Worker route, not a page: a plain anchor so the router neither
            normalizes it to a trailing slash (/api/pay/checkout/ answers 404)
            nor prefetches it with a HEAD on every page load. */}
        <a className="iis-header-pro" href="/api/pay/checkout?plan=pro" data-shipsite-checkout="true" data-product="pro" data-shipsite-cta="checkout" data-shipsite-moment="header" data-shipsite-offer="pro">Pro — $9/mo</a></>}
      menuLabel="Menu"
    />
  );
}

export function SiteFooter({ config = siteConfig }: { config: SiteConfig }) {
  const brandName = config.brandName || "Increase Image Size";

  const footerGroups: Group[] = config.footerGroups ?? [];

  // Nothing the site publishes may be reachable only by hand: a route the
  // config nav and footer groups both leave out joins one last column.
  const linked = new Set<string>(["/"]);
  for (const group of footerGroups) for (const link of group.links) linked.add(link.href);
  for (const link of config.nav ?? []) linked.add(link.href);
  for (const group of config.navGroups ?? []) for (const item of group.items) linked.add(item.href);

  const unlinked = (config.routes ?? [])
    .filter((route) => !linked.has(route.path))
    .map((route) => ({ href: route.path, label: route.navLabel || route.title || route.path }));

  const footerColumns: Group[] = [
    ...footerGroups,
    ...(unlinked.length ? [{ title: "All pages", links: unlinked }] : []),
  ];

  return (
    <Footer
      smallprint={
        <>
          <span>© {new Date().getFullYear()} {brandName}. Images are sized in your own browser.</span>
          {config.footerNote ? <span>{config.footerNote}</span> : null}
        </>
      }
    >
      {footerColumns.map((group) => (
        <div className="iis-footer-col" key={group.title}>
          <h2>{group.title}</h2>
          <ul>
            {group.links.map((link) => (
              <li key={group.title + "-" + link.href + "-" + link.label}>
                <Link href={link.href}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Footer>
  );
}
