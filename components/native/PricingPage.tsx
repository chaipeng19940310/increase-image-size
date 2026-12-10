import { Container, Section, Cards } from "@/components/Layout";
import RecentResults from "@/components/RecentResults";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import {
  PageShell,
  PageHero,
  ContentSections,
  renderCopy,
  Faq,
  type Sec,
} from "./PageShell";

/** The paid checkout for one tier: the click is the link, so the browser leaves at once. */
function CheckoutLink({ product, price, children }: { product: string; price: string; children: string }) {
  return (
    <a
      className="btn btn--primary tier__cta"
      href={`/api/pay/checkout?plan=${product}`}
      data-shipsite-checkout
      data-product={product}
    >
      {children}
      <span className="tier__price-note">{price}</span>
    </a>
  );
}

function PlansSection({ section }: { section: Sec }) {
  const items = section.items ?? [];
  const [free, monthly, yearly] = items;
  return (
    <Section id={section.id} title={section.title} lead={section.body}>
      <Cards>
        {[free, monthly, yearly].map((item, index) =>
          item ? (
            <div className="tier" key={item.title ?? index} data-tier={index === 0 ? "free" : "pro"}>
              {index === 1 ? (
                <p className="tier__badge">Most people start here</p>
              ) : null}
              <h3>{item.title}</h3>
              <p>{renderCopy(item.body ?? "")}</p>
              {index === 1 ? (
                <CheckoutLink product="pro" price="$9/mo">Go Pro monthly</CheckoutLink>
              ) : null}
              {index === 2 ? (
                <CheckoutLink product="pro-annual" price="$90/yr">Go Pro yearly</CheckoutLink>
              ) : null}
            </div>
          ) : null,
        )}
      </Cards>
      <RecentResults />
      <p className="tier__refunds">
        <strong>Refunds &amp; cancellation.</strong> Cancel anytime from your billing
        portal — the renewal stops at once and your access stays until the end of
        the paid period. A mistaken or duplicate charge within 14 days gets a
        full refund on request — just contact us.
      </p>
      <p className="tier__manage">
        Already subscribed?{" "}
        <a className="quiet-link" href="/api/pay/portal" data-shipsite-billing-portal>
          Manage or cancel your plan
        </a>
      </p>
    </Section>
  );
}

export default function PricingPage({ route, content, config }: { route: { path: string }; content: PageContent; config: SiteConfig }) {
  return (
    <PageShell config={config} current={route.path}>
      <PageHero doc={content} />
      {content.sections.map((section) =>
        section.id === "plans" ? <PlansSection key={section.id} section={section} /> : null,
      )}
      <ContentSections sections={content.sections} skipIds={["plans"]} />
      <Faq faq={content.faq} title="Billing questions" />
    </PageShell>
  );
}
