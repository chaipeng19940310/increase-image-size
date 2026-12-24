"use client";

// /pricing/ — the pricing contract rendered. Every number on this page (the
// $9 monthly price, the $7.50 monthly equivalent of the $90 yearly plan, the
// 30/300/10/300 quotas) is the number checkout charges and GET /api/pay/plan
// serves. Both billing periods stay in the page's HTML; the toggle only
// decides which set the visitor is looking at.
import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { track } from "@/lib/shipsite-events";
import { uiStringsFor } from "@/lib/ui-strings";
import { Faq, RichText, type FaqItem, type Section, type SectionTable } from "./ContentBlocks";
import type { NativeRouteProps } from "./registry";

type Variant = {
  id: string | null; // null = the free tool: no checkout, no card
  price: string; // the big figure: what is paid today ($0/$9) or the monthly equivalent of the yearly plan ($7.50)
  period: string;
  terms: string; // one line of billing terms, the same words checkout states
  body: string;
  offer: string;
  button: string;
  checkoutHref: string | null;
};
type Card = { name: string; variants: Variant[] };

/** Public plans: Free and Pro, with monthly and yearly Pro billing. */
const SOLD = ["Free", "Pro"];

function variantFor(item: { title: string; body?: string }): { name: string; variant: Variant } | null {
  const isYear = /year/i.test(item.title);
  // "Pro" and "Pro yearly" both belong on the Pro card; the yearly variant
  // switches in with the toggle and shows the $7.50 monthly equivalent.
  const name = item.title.split(" · ")[0].replace(/\s*yearly$/i, "").trim();
  if (!SOLD.includes(name)) return null;
  const body = item.body ?? "";
  if (name === "Free") {
    return {
      name,
      variant: {
        id: null,
        price: "$0",
        period: "free to use",
        terms: "",
        body,
        offer: "",
        button: "Use the free tool",
        checkoutHref: null,
      },
    };
  }
  if (/year/i.test(item.title)) {
    return {
      name,
      variant: {
        id: "pro-annual",
        price: "$7.50",
        period: "a month",
        terms: "Billed $90 yearly, save $18 a year against paying monthly. Renews until you cancel. Full refund within 14 days.",
        body,
        offer: "pro-annual",
        button: "Get Pro — $90 a year",
        checkoutHref: "/api/pay/checkout?plan=pro-annual",
      },
    };
  }
  return {
    name,
    variant: {
      id: "pro",
      price: "$9",
      period: "a month",
      terms: "Billed $9 monthly, cancel anytime. Renews until you cancel. Full refund within 14 days.",
      body,
      offer: "pro",
      button: "Get Pro — $9/month",
      checkoutHref: "/api/pay/checkout?plan=pro",
    },
  };
}

function isActive(variant: Variant, billing: "monthly" | "annual"): boolean {
  if (!variant.id) return true;
  return billing === "annual" ? /-annual$/.test(variant.id) : !/-annual$/.test(variant.id);
}

function ComparisonTable({ table }: { table: SectionTable }) {
  const head = table.columns ?? table.head ?? [];
  const rows = (table.rows ?? []).map((row) => (Array.isArray(row) ? row : row.cells ?? []));
  if (!rows.length) return null;
  return (
    <div className="table-box">
      <table className="data-table">
        {table.caption ? <caption>{table.caption}</caption> : null}
        {head.length ? (
          <thead>
            <tr>
              {head.map((cell) => (
                <th key={cell} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {rows.map((row) => (
            <tr key={row.join("|")}>
              {row.map((cell, index) =>
                index === 0 ? (
                  <th key={index} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={index}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PricingPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en") as unknown as Record<string, string | undefined>;
  const word = (key: string, fallback: string) => t[key] ?? fallback;
  const sections = (content.sections ?? []) as Section[];
  const lead = (content.heroText ?? "").trim();
  const faq = (content.faq ?? []) as FaqItem[];
  const plans = sections.find((section) => section.id === "plans");
  const comparison = sections.find((section) => section.id === "comparison");
  const faqSection = sections.find((section) => section.id === "faq");
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");

  // The page shows prices: the funnel's price_view fires once per load.
  useEffect(() => {
    track("price_view", { moment: "page" });
  }, []);

  const cards: Card[] = [];
  for (const item of plans?.items ?? []) {
    const found = variantFor(item);
    if (!found) continue;
    let card = cards.find((entry) => entry.name === found.name);
    if (!card) {
      card = { name: found.name, variants: [] };
      cards.push(card);
    }
    card.variants.push(found.variant);
  }

  const freeCta = content.ctas?.[0];

  return (
    <>
      <SiteHeader config={config} path={route.path} />
      <main id="main">
        <section className="pricing-hero" aria-labelledby="pricing-title">
          <div className="wrap">
            <h1 id="pricing-title">{content.h1}</h1>
            {lead ? (
              <p className="pricing-lead">
                <RichText text={lead} />
              </p>
            ) : null}
            <div className="billing-toggle" role="group" aria-label={word("billingToggleLabel", "Billing period")}>
              <button
                type="button"
                aria-pressed={billing === "monthly"}
                onClick={() => setBilling("monthly")}
                className="billing-option"
              >
                {word("billingMonthly", "Monthly")}
              </button>
              <button
                type="button"
                aria-pressed={billing === "annual"}
                onClick={() => setBilling("annual")}
                className="billing-option"
              >
                {word("billingAnnual", "Yearly")}
              </button>
            </div>
          </div>
        </section>

        <section className="band" id="plans" aria-labelledby="plans-title">
          <div className="wrap">
            <h2 id="plans-title">{plans?.title ?? word("plansHeading", "The plans")}</h2>
            {plans?.body ? (
              <p className="lede">
                <RichText text={plans.body} />
              </p>
            ) : null}
            <div className="pricing-grid">
              {cards.map((card) => (
                <div className="plan-card" key={card.name} data-featured={card.name === "Pro"}>
                  <div className="plan-card-head">
                    <h3 className="plan-name">{card.name}</h3>
                    {card.name === "Pro" ? (
                      <span className="plan-tag">{word("recommended", "Recommended")}</span>
                    ) : null}
                  </div>
                  {card.variants.map((variant) => {
                    const active = isActive(variant, billing);
                    return (
                      <div key={variant.id ?? "free"} className={`plan-variant${active ? "" : " is-off"}`} hidden={!active}>
                        <p className="plan-price">
                          <span className="plan-price-amount">{variant.price}</span>
                          <span className="plan-price-period">{variant.period}</span>
                        </p>
                        {variant.terms ? (
                          <p className="plan-note">
                            <RichText text={variant.terms} />
                          </p>
                        ) : null}
                        {variant.body ? (
                          <p className="plan-body">
                            <RichText text={variant.body} />
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                  <div className="plan-ctas">
                    {card.variants.map((variant) => {
                      const active = isActive(variant, billing);
                      if (!variant.id) {
                        return (
                          <Link
                            key="free"
                            className={`ss-primary plan-cta${active ? "" : " is-off"}`}
                            href={freeCta?.href ?? "/"}
                            hidden={!active}
                          >
                            {freeCta?.label ?? word("planFreeCta", "Use the free tool")}
                          </Link>
                        );
                      }
                      return (
                        <a
                          key={variant.id}
                          className={`ss-primary plan-cta${active ? "" : " is-off"}`}
                          href={variant.checkoutHref ?? "/api/pay/checkout"}
                          data-shipsite-checkout
                          data-shipsite-cta
                          data-shipsite-moment="page"
                          data-shipsite-offer={variant.offer}
                          data-product={variant.id}
                          onClick={() => track("cta_click", { moment: "page", offer_id: variant.offer })}
                          rel="nofollow"
                          hidden={!active}
                        >
                          {variant.button}
                        </a>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <p className="lede pricing-manage">
              Already subscribed?{" "}
              <a href="/api/pay/portal" data-shipsite-billing-portal="true">
                Manage or cancel your subscription
              </a>
              .
            </p>
          </div>
        </section>

        {comparison ? (
          <section className="band band-alt" id="comparison" aria-labelledby="comparison-title">
            <div className="wrap">
              <h2 id="comparison-title">{comparison.title}</h2>
              {comparison.body ? (
                <p className="lede">
                  <RichText text={comparison.body} />
                </p>
              ) : null}
              {comparison.table ? <ComparisonTable table={comparison.table} /> : null}
            </div>
          </section>
        ) : null}

        {faqSection?.body ? (
          <section className="band" id="billing-intro">
            <div className="wrap wrap-narrow">
              <p className="lede">
                <RichText text={faqSection.body} />
              </p>
            </div>
          </section>
        ) : null}

        <Faq items={faq} heading={faqSection?.title ?? word("faqHeading", "Billing questions")} />
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
