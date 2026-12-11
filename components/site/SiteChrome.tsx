// The site's header and footer: the brand and the short nav row, the Pro entry
// at the right, one drawer on a phone, and footer columns that carry every page
// the site publishes.
import Link from "next/link";
import config from "../../lib/site-config.json";
import { Header, Footer } from "@/components/Layout";
import { AccountArea } from "@/components/AccountArea";

type NavLink = { label: string; href: string };
type Group = { title: string; links: NavLink[] };

const cfg = config as unknown as {
  brandName?: string;
  brandLogo?: string | null;
  nav?: NavLink[];
  footerGroups?: Group[];
  footerNote?: string;
  routes?: Record<string, { title?: string }>;
};

const brandName = cfg.brandName || "Increase Image Size";
const logoSrc = typeof cfg.brandLogo === "string" && cfg.brandLogo ? cfg.brandLogo : null;
const nav: NavLink[] = Array.isArray(cfg.nav) ? cfg.nav : [];
const footerGroups: Group[] = Array.isArray(cfg.footerGroups) ? cfg.footerGroups : [];

const routePairs: Array<[string, string]> = Object.entries(cfg.routes ?? {}).map(([href, route]) => [
  href,
  (route && route.title) || href,
]);

const linked = new Set<string>(["/"]);
for (const group of footerGroups) for (const link of group.links) linked.add(link.href);
for (const link of nav) linked.add(link.href);

// Nothing the site publishes may be reachable only by hand: a route the config
// nav and footer groups both leave out joins one last column of the footer.
const unlinked = routePairs.filter(([href]) => !linked.has(href));

const footerColumns: Group[] = [
  ...footerGroups,
  ...(unlinked.length
    ? [{ title: "All pages", links: unlinked.map(([href, label]) => ({ href, label })) }]
    : []),
];

function Brand() {
  return (
    <Link className="iis-brand" href="/" aria-label={brandName} prefetch={false}>
      {logoSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="iis-brand-mark" src={logoSrc} alt="" width={30} height={30} />
      ) : null}
      <span className="iis-brand-name">{brandName}</span>
    </Link>
  );
}

export function SiteHeader({ current }: { current?: string }) {
  const links = nav.map((link) => (
    <Link key={link.href} href={link.href} prefetch={false} aria-current={current === link.href ? "page" : undefined}>
      {link.label}
    </Link>
  ));
  return (
    <Header
      brand={<Brand />}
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

export function SiteFooter() {
  return (
    <Footer
      smallprint={
        <>
          <span>© {new Date().getFullYear()} {brandName}. Images are sized in your own browser.</span>
          {cfg.footerNote ? <span>{cfg.footerNote}</span> : null}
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
