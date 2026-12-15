"use client";

import { ENTRY_OFFER } from "../../lib/plans";
import { track } from "@/lib/shipsite-events";
import Link from "next/link";
import { useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { Faq, RichText, type FaqItem, type Section, type SectionTable } from "./ContentBlocks";
import type { NativeRouteProps } from "./registry";

type Variant = { id: string | null; price: string; body: string };
type Card = { name: string; variants: Variant[] };

/** Public plans: Free and Pro, with monthly and yearly Pro billing. */
const SOLD = ["Free", "Pro"];

function variantFor(item: { title: string; body?: string }): { name: string; variant: Variant } | null {
  const [name, price = ""] = item.title.split(" · ");
  if (!SOLD.includes(name)) return null;
  const annual = /year/i.test(price);
  const id = name === "Free" ? null : annual ? `${name.toLowerCase()}-annual` : /month/i.test(price) ? name.toLowerCase() : null;
  return { name, variant: { id, price, body: item.body ?? "" } };
}

function amount(text: string): number | null {
  const match = /\$\s*([\d.]+)/.exec(text);
  return match ? Number(match[1]) : null;
}

function isActive(variant: Variant, billing: "monthly" | "annual"): boolean {
  if (!variant.id) return true;
  return billing === "annual" ? /-annual$/.test(variant.id) : !/-annual$/.test(variant.id);
}

function ComparisonTable({ table, billing }: { table: SectionTable; billing: "monthly" | "annual" }) {
  const head = table.columns ?? table.head ?? [];
  const rows = (table.rows ?? [])
    .map((row) => (Array.isArray(row) ? row : row.cells ?? []))
    .filter((row) => /^(Free|Pro|Studio)\b/.test(row[0] ?? ""))
    .filter((row) => /^Free\b/.test(row[0] ?? "") || (billing === "annual" ? /year/i : /month/i).test(row[1] ?? ""));
  if (!rows.length) return null;
  const checked = table.lastCheckedAt;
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
      {checked ? (
        <p className="table-date">
          Checked <time dateTime={checked}>{checked}</time>
        </p>
      ) : null}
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
              {cards.map((card) => {
                const monthly = card.variants.find((variant) => /month/i.test(variant.price));
                const annual = card.variants.find((variant) => /year/i.test(variant.price));
                const perMonth = amount(monthly?.price ?? "");
                const perYear = amount(annual?.price ?? "");
                const saving = perMonth && perYear ? Math.round(perMonth * 12 - perYear) : null;
                return (
                  <div className="plan-card" key={card.name} data-featured={card.name === "Pro"}>
                    <div className="plan-card-head">
                      <h3 className="plan-name">{card.name}</h3>
                      {card.name === "Pro" ? (
                        <span className="plan-tag">{word("recommended", "Recommended")}</span>
                      ) : null}
                    </div>
                    {card.variants.map((variant) => {
                      const active = isActive(variant, billing);
                      const isAnnual = Boolean(variant.id && /year/i.test(variant.price));
                      const big = amount(variant.price);
                      return (
                        <div key={variant.id ?? "free"} className={`plan-variant${active ? "" : " is-off"}`} hidden={!active}>
                          <p className="plan-price">
                            <span className="plan-price-amount">{big !== null ? `$${big}` : variant.price}</span>
                            <span className="plan-price-period">
                              {variant.id
                                ? isAnnual
                                  ? `${word("perYear", "a year")}, billed yearly`
                                  : `${word("perMonth", "a month")}, ${word("cancelAnytime", "cancel anytime")}`
                                : word("planFreePeriod", "free to use")}
                            </span>
                          </p>
                          {isAnnual && saving ? (
                            <p className="plan-note">
                              {word("savePrefix", "Save")} ${saving} {word("saveSuffix", "against twelve monthly payments")}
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
                              {freeCta?.label ?? word("planFreeCta", "Start with a free image")}
                            </Link>
                          );
                        }
                        return (
                          <a
                            key={variant.id}
                            className={`ss-primary plan-cta${active ? "" : " is-off"}`}
                            href={`/api/pay/checkout?plan=${variant.id}`}
                            data-shipsite-checkout
                            data-shipsite-cta
                            data-shipsite-moment="page"
                            data-shipsite-offer={`${variant.id}`}
                            data-product={variant.id}
                            onClick={() => track("cta_click", { moment: "page", offer_id: variant.id ?? "" })}
                            rel="nofollow"
                            hidden={!active}
                          >
                            {variant.id === "pro"
                              ? ENTRY_OFFER.button
                              : `From $9/month with Pro · Get ${card.name} — $${amount(variant.price)}/${variant.id.endsWith("-annual") ? "year" : "month"}`}
                          </a>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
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
              {comparison.table ? <ComparisonTable table={comparison.table} billing={billing} /> : null}
              {route.lastModified && (
                <p className="table-date">
                  Last updated <time dateTime={route.lastModified}>
                    {new Date(route.lastModified).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })}
                  </time>
                </p>
              )}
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
