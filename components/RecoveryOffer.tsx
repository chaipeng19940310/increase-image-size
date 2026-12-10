"use client";

/*
 * Abandoned-checkout recovery (orq_r1er3n5lyh): when a visitor clicks a
 * checkout link but the payment never finishes, a later visit offers the
 * plan they left — once, with a clear dismiss. The plan is remembered
 * locally (localStorage) by FunnelReporter's checkout click handler; the
 * offer links back through /api/pay/checkout, so the sign-in gate still
 * runs first and nothing reaches the payment provider unsigned-in.
 */

import { useEffect, useState } from "react";
import { track } from "@/components/FunnelReporter";

const LEFT_KEY = "shipsite_checkout_left";
const SHOWN_KEY = "shipsite_checkout_recovered";
const MIN_AGE_MS = 30 * 60 * 1000; // recover only after a real gap, not mid-flow

const PLAN_NAMES: Record<string, string> = { pro: "Pro" };

export default function RecoveryOffer() {
  const [plan, setPlan] = useState<string | null>(null);

  useEffect(() => {
    let left: { plan?: string; at?: number } | null = null;
    try {
      if (window.localStorage.getItem(SHOWN_KEY)) return;
      left = JSON.parse(window.localStorage.getItem(LEFT_KEY) ?? "null");
    } catch {
      return;
    }
    if (!left?.plan || typeof left.at !== "number") return;
    if (Date.now() - left.at < MIN_AGE_MS) return;
    setPlan(left.plan);
    track("checkout_recovery_shown", { plan: left.plan });
  }, []);

  if (!plan) return null;
  const name = PLAN_NAMES[plan] ?? plan;

  function close(event: string) {
    track(event, { plan: plan ?? "" });
    try {
      window.localStorage.setItem(SHOWN_KEY, "1");
      window.localStorage.removeItem(LEFT_KEY);
    } catch {
      // ignore
    }
    setPlan(null);
  }

  return (
    <aside className="recovery" role="region" aria-label="Finish your checkout">
      <p className="recovery__text">
        You started the {name} checkout earlier and didn&apos;t finish. You can pick it up when you&apos;re
        ready — your plan is {name}.
      </p>
      <div className="recovery__actions">
        <a
          className="btn btn--primary"
          href={`/api/pay/checkout?plan=${encodeURIComponent(plan)}`}
          data-shipsite-checkout
          onClick={() => close("checkout_recovered")}
        >
          Resume the {name} checkout
        </a>
        <button type="button" className="btn btn--secondary" onClick={() => close("checkout_recovery_dismissed")}>
          No thanks
        </button>
      </div>
    </aside>
  );
}
