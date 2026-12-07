import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { CtaLink, Faq, MdText, Sections, TableBlock } from "./PageBits";
import { pageWords } from "@/lib/ui-strings";

import type { NativeRouteProps } from "./registry";

// Plans, comparison, then the questions a buyer asks before checkout.
// The two Pro cards carry their own checkout links (monthly and yearly both
// live in the page's HTML); Free links back to the tool.
export default function PricingPage({ content, config, route }: NativeRouteProps) {
  const plans = content.sections.find((s) => s.id === "plans");
  const compare = content.sections.find((s) => s.table);
  const rest = content.sections.filter((s) => s !== plans && s !== compare);
  const freeCta = content.ctas.find((c) => !c.primary);
  const proCtas = content.ctas.filter((c) => c.primary || c.action === "checkout");
  const monthly = proCtas.find((c) => c.product === "pro");
  const yearly = proCtas.find((c) => c.product === "pro-annual");
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="hero-band">
          <div className="hero-inner">
            <h1>{content.h1}</h1>
            <p>{renderCopy(content.heroText)}</p>
            <div className="cta-row">
              <a className="btn-primary" href="/api/pay/checkout?plan=pro" data-shipsite-checkout data-product="pro">
                {monthly?.label ?? "Get Pro"}
              </a>
              {freeCta ? <CtaLink cta={freeCta} routePath={route.path} /> : null}
            </div>
          </div>
        </div>
        <div className="page-body">
          <div className="page-body-inner">
          {plans ? (
            <section className="page-sec wide" id={plans.id}>
              <h2>{plans.title}</h2>
              {plans.body ? <div className="page-sec-body"><MdText text={plans.body} /></div> : null}
              <div className="plans">
                {plans.items?.map((item, i) => {
                  const cta = i === 0 ? freeCta : i === 1 ? monthly : yearly;
                  const yearlyPlan = i === 2;
                  return (
                    <article key={item.title} className={yearlyPlan ? "plan plan-best" : "plan"}>
                      {yearlyPlan ? <p className="plan-badge">{pageWords.bestValue}</p> : null}
                      <h3>{item.title}</h3>
                      <MdText text={item.body} />
                      {cta ? (
                        <div className="plan-cta">
                          <CtaLink cta={cta} routePath={route.path} />
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}
          {compare?.table ? (
            <section className="page-sec wide" id={compare.id}>
              <h2>{compare.title}</h2>
              {compare.body ? <div className="page-sec-body"><MdText text={compare.body} /></div> : null}
              <TableBlock table={compare.table} />
            </section>
          ) : null}
          <Sections sections={rest} />
          {content.faq?.length ? <Faq items={content.faq} title={pageWords.faqTitle} /> : null}
          </div>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
