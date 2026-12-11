"use client";

// The billing toggle: both prices stay in the page's HTML, and the toggle only
// decides which set the visitor is looking at (the stylesheet reads the same
// attribute, so the price and its checkout link always swap together).
import { useState } from "react";
import { ANNUAL, PRICING_COPY } from "@/lib/plans";

function apply(a: boolean) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-billing", a ? "annual" : "monthly");
}

export function BillingToggle() {
  const [annual, setAnnual] = useState(false);
  return (
    <div className="iis-billing" role="group" aria-label={PRICING_COPY.billingLegend}>
      <button
        type="button"
        className="iis-billing-btn"
        aria-pressed={!annual}
        data-billing="monthly"
        onClick={() => {
          setAnnual(false);
          apply(false);
        }}
      >
        {PRICING_COPY.monthly}
      </button>
      <button
        type="button"
        className="iis-billing-btn"
        aria-pressed={annual}
        data-billing="annual"
        onClick={() => {
          setAnnual(true);
          apply(true);
        }}
      >
        {PRICING_COPY.annual} <span className="iis-billing-save">{PRICING_COPY.save}</span>
      </button>
      <p className="iis-billing-now">
        {annual ? ANNUAL.billed : PRICING_COPY.monthlyNote}
      </p>
    </div>
  );
}
