"use client";

import { useEffect } from "react";
import { installShipsiteFunnel } from "@/components/funnel-reporter";

// The site's one event helper (measurement contract,
// .shipsite/plan/owner-accounts.md "Analytics"): every funnel event goes
// through track() the same way — window.__shipsiteEvents, the page's
// analytics tags in production, then POST /api/_site/events on the site's
// own Worker. The site measures in "aggregate" mode, so no sid is sent and
// nothing is kept in the browser to measure with (no cookie, no storage).
type EventProps = Record<string, string | number | boolean>;

type FunnelEvent = { name: string; path: string; at: string };

export function track(name: string, props: EventProps = {}): void {  const path = window.location.pathname;
  const w = window as unknown as {
    __shipsiteEvents?: FunnelEvent[];
    gtag?: (...args: unknown[]) => void;
    clarity?: (...args: unknown[]) => void;
  };
  w.__shipsiteEvents = w.__shipsiteEvents ?? [];
  w.__shipsiteEvents.push({ name, path, at: new Date().toISOString() });
  // Clarity (owner-accounts.md "Events"): tag each recording with the
  // event name and the funnel step, so Studio can filter on it.
  w.clarity?.("event", name);
  w.clarity?.("set", "funnel_step", name);
  if (process.env.NEXT_PUBLIC_BUILD_ENV === "production") w.gtag?.("event", name, props);
  const body = JSON.stringify({ name, path, props });
  if (typeof navigator.sendBeacon === "function") {
    navigator.sendBeacon("/api/_site/events", new Blob([body], { type: "application/json" }));
  } else {
    void fetch("/api/_site/events", { method: "POST", body, keepalive: true }).then((r) => r.body?.cancel());
  }
}

// first_paid_use: the first time a buyer's paid plan produces a result in
// this page load, once per buyer, reported from the page with {plan_id}
// (contract: "the first paid run … once per buyer, from the page"). The
// plan state comes from the site's own /api/pay/plan; deduplicated for the
// page load in memory only — the site keeps nothing in the browser to
// measure with in "aggregate" mode.
let firstPaidUseSent = false;

export async function reportFirstPaidUse(): Promise<void> {
  if (firstPaidUseSent) return;
  try {
    const response = await fetch("/api/pay/plan");
    if (!response.ok) return;
    const plan = (await response.json()) as { paid?: boolean; plan?: string };
    if (!plan.paid) return;
    firstPaidUseSent = true;
    track("first_paid_use", { plan_id: plan.plan ?? "pro" });
  } catch {
    // The tool result stays usable when the plan lookup fails.
  }
}

// Installs the one selling-funnel delegate (selling-funnel.v1, copied
// verbatim into components/funnel-reporter.js): paywall_shown when an
// OfferCard/LimitCard/WaitCompare becomes visible, cta_click when its
// button is pressed (with ?sfr=&offer=&variant=&moment= added to the
// checkout href), both through track() above.
export default function FunnelReporter(): null {
  useEffect(() => {
    installShipsiteFunnel(track);
    // visit: the first page view of the tab (static export = one page load
    // per tab), so the owner sees each visit in the D1 record.
    track("page_view", { entrance: true });
    // checkout_click: pressed a buy/checkout control (the paid funnel's key
    // event, its own step so the conversion check can read it). The one
    // [data-shipsite-checkout] delegate here is the only place a buy click is
    // tracked, so one click is one event.
    const onCheckout = (event: MouseEvent): void => {
      const el = (event.target as Element | null)?.closest?.("[data-shipsite-checkout]");
      if (!el) return;
      const url = new URL(el.getAttribute("href") ?? "/api/pay/checkout", window.location.href);
      const plan = url.searchParams.get("plan") ?? "pro";
      track("checkout_click", { plan });
      // Abandoned-checkout recovery (orq_r1er3n5lyh): remember the plan the
      // visitor started checkout with, so a later visit can offer it back —
      // once, with a clear dismiss (RecoveryOffer). Local to this browser.
      try {
        window.localStorage.setItem("shipsite_checkout_left", JSON.stringify({ plan, at: Date.now() }));
      } catch {
        // storage unavailable (private mode): recovery simply never shows
      }
    };
    document.addEventListener("click", onCheckout, true);
    return () => document.removeEventListener("click", onCheckout, true);
  }, []);
  return null;
}
