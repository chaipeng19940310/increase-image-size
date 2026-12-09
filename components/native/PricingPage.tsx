import { Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { rich } from "@/components/native/rich";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig } from "@/lib/site-config";
import content from "@/content/pricing.json";

const t = uiStringsFor(siteConfig.language);

const plans = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    per: "",
    body: "For an occasional upload that needs a size fix. Use the tool in your browser, no account needed.",
    features: ["Full resize tool", "1 image per job", "No account needed"],
    cta: null as { label: string; href: string; product: string } | null,
  },
  {
    id: "pro",
    name: "Pro",
    price: "$5",
    per: "/month, billed monthly",
    body: "For freelancers and shop owners who resize a few times a week.",
    features: ["30 images per batch job", "10 saved presets", "Same quality on every job"],
    cta: { label: "Start with Pro monthly", href: "/api/pay/checkout?plan=pro", product: "pro" },
  },
  {
    id: "pro-yearly",
    name: "Pro (yearly)",
    price: "$4.17",
    per: "/month, billed $50 yearly",
    body: "17% less than paying month to month. Same 30 images per batch job and 10 saved presets.",
    features: ["30 images per batch job", "10 saved presets", "Save $10 a year"],
    cta: { label: "Start with Pro yearly", href: "/api/pay/checkout?plan=pro-annual", product: "pro-annual" },
  },
];

export default function PricingPage() {
  const table = content.sections.find((s) => s.id === "comparison")?.table;
  const faq = content.sections.find((s) => s.id === "faq");
  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/pricing/" />
      <main id="main">
        <header className="page-hero">
          <div className="container">
            <h1>{content.h1}</h1>
            <p className="lede">{renderCopy(content.heroText)}</p>
          </div>
        </header>

        <Section id="plans" title="Plans" lead={rich(content.sections[0].body, "plans")}>
          <div className="tier-grid">
            {plans.map((p) => (
              <article key={p.id} className={`tier-card${p.id === "pro" ? " tier-featured" : ""}`}>
                <h3>{p.name}</h3>
                <p className="tier-price">
                  <strong>{p.price}</strong> {p.per}
                </p>
                <p>{p.body}</p>
                <ul>
                  {p.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                {p.cta ? (
                  <a
                    className="btn btn-primary tier-cta"
                    href={p.cta.href}
                    data-shipsite-checkout
                    data-product={p.cta.product}
                  >
                    {p.cta.label}
                  </a>
                ) : (
                  <a className="btn btn-ghost tier-cta" href="/">
                    Use the tool free
                  </a>
                )}
              </article>
            ))}
          </div>
          <p className="fineprint">
            Already subscribed?{" "}
            <a href="/api/pay/portal" data-shipsite-billing-portal>
              Manage or cancel your Pro plan
            </a>{" "}
            — or write to us through the <a href="/contact/">contact page</a> and we will handle it.
          </p>
        </Section>

        {table && (
          <Section id="comparison" title="What separates the plans" lead={rich(content.sections[1].body, "cmp")}>
            <div className="table-scroll">
              <table className="data-table">
                <caption>{table.caption}</caption>
                <thead>
                  <tr>
                    <th scope="col">Plan</th>
                    {table.columns.map((c) => (
                      <th scope="col" key={c}>
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row) => (
                    <tr key={row.cells[0]}>
                      {row.cells.map((cell, i) =>
                        i === 0 ? (
                          <th scope="row" key={i}>
                            {cell}
                          </th>
                        ) : (
                          <td key={i}>{cell}</td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="fineprint">
                Checked <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
              </p>
            </div>
          </Section>
        )}

        {faq && (
          <Section id="faq" title={faq.title} lead={rich(faq.body, "faq")}>
            <div className="faq-list">
              {faq.items?.map((item) => (
                <details key={item.title}>
                  <summary>{item.title}</summary>
                  <p>{rich(item.body, item.title)}</p>
                </details>
              ))}
            </div>
          </Section>
        )}
      </main>
      <SiteFooter config={siteConfig} />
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
