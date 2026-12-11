// Pricing: two tiers side by side, the price the buyer pays today as the large
// figure, one comparison table, then the questions people ask before paying.
import content from "../../content/pricing.json";
import type { PageContent } from "@/lib/content";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { Faq, SectionList, CopyInline } from "./PageParts";
import { BillingToggle } from "./BillingToggle";
import { ANNUAL, COMPARE_ROWS, PLANS, PRICING_COPY } from "@/lib/plans";
import { uiStringsFor } from "@/lib/ui-strings";

const page = content as unknown as PageContent;
const free = PLANS[0];
const pro = PLANS[1];

export default function PricingPage() {
  const ui = uiStringsFor("en");
  return (
    <>
      <SiteHeader config={siteConfig} current="/pricing/" />
      <main id="main">
        <section className="iis-doc-head" id="pricing">
          <div className="iis-wrap">
            <h1 className="iis-h1">{page.h1}</h1>
            <p className="iis-lead"><CopyInline text={page.heroText} /></p>
            <BillingToggle />
            <div className="iis-plans">
              <article className="iis-plan iis-plan-free">
                <h2 className="iis-plan-name">{free.name}</h2>
                <p className="iis-plan-price">
                  <span className="iis-price">{free.price}</span>
                  <span className="iis-price-period">{free.period}</span>
                </p>
                <p className="iis-plan-note">{PRICING_COPY.freeNote}</p>
                <ul className="iis-plan-list">
                  {free.highlights.map((line) => <li key={line}>{line}</li>)}
                </ul>
                <a className="iis-secondary iis-plan-cta" href="/#tool">{PRICING_COPY.freeCta}</a>
              </article>
              <article className="iis-plan iis-plan-pro" data-recommended="true">
                <p className="iis-plan-flag">{PRICING_COPY.recommended}</p>
                <h2 className="iis-plan-name">{pro.name}</h2>
                <p className="iis-plan-price" data-billing-price="monthly">
                  <span className="iis-price">{pro.price}</span>
                  <span className="iis-price-period">{PRICING_COPY.perMonth}</span>
                </p>
                <p className="iis-plan-price" data-billing-price="annual">
                  <span className="iis-price">{ANNUAL.monthly.replace(" a month", "")}</span>
                  <span className="iis-price-period">{PRICING_COPY.perMonth}</span>
                  <span className="iis-plan-note">{ANNUAL.billed} · {ANNUAL.saving}</span>
                </p>
                <p className="iis-plan-note">{pro.note}</p>
                <ul className="iis-plan-list">
                  {pro.highlights.map((line) => <li key={line}>{line}</li>)}
                </ul>
                <a className="iis-primary iis-plan-cta" href={pro.checkout ?? "/pricing/"} data-shipsite-checkout="true" data-product="pro" data-shipsite-cta="" data-shipsite-moment="pricing" data-shipsite-offer="pro" data-billing-cta="monthly" rel="nofollow">
                  {PRICING_COPY.proCtaMonthly}
                </a>
                <a className="iis-primary iis-plan-cta" href={ANNUAL.checkout} data-shipsite-checkout="true" data-product="pro-annual" data-shipsite-cta="" data-shipsite-moment="pricing" data-shipsite-offer="pro-annual" data-billing-cta="annual" rel="nofollow">
                  {PRICING_COPY.proCtaAnnual}
                </a>
                <p className="iis-plan-terms">{PRICING_COPY.proTerms} <a className="iis-link" href="/refund/">Refund and cancellation</a>.</p>
              </article>
            </div>
            <p>
              <a className="iis-link" id="manage-subscription" href="/api/pay/portal" data-shipsite-billing-portal="true" rel="nofollow">
                Manage or cancel your subscription
              </a>
            </p>
          </div>
        </section>
        <section className="iis-compare">
          <div className="iis-wrap">
            <h2 className="iis-h2">{PRICING_COPY.compareHeading}</h2>
            <div className="iis-table-box">
            <table className="iis-table iis-compare-table">
              <thead>
                <tr><th scope="col">Feature</th><th scope="col">Free</th><th scope="col">Pro</th></tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    <td>{row.free}</td>
                    <td>{row.pro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </section>
        <SectionList content={page} />
        <Faq content={page} heading={PRICING_COPY.faqHeading} />
        <section className="iis-closing">
          <div className="iis-wrap">
            <a className="iis-cta" href="/#tool">{ui.sizeAnImage}</a>
          </div>
        </section>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
