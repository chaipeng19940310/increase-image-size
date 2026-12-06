"use client";
// The owner's analytics tags, read from lib/site-config.json (key
// analyticsTags) and loaded on the production site only — never on a preview,
// which the Worker marks with the shipsite-environment meta. The component
// renders nothing: after mount it appends each platform's script with
// document.createElement, and vendor bootstrap code is written as ordinary
// code — no <script> element and no dangerouslySetInnerHTML (the code check
// refuses both), so the CSP manifest only needs each vendor's host, which
// scripts/csp-script-hosts.mjs already allows. No DNS, zone, route or custom
// domain is touched by any of this; "domain" below is only Plausible's
// data-domain script attribute.
// Measurement contract: .shipsite/plan/owner-accounts.md, "Analytics".
import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

type Tags = {
  ga4?: string;
  clarity?: string;
  cloudflare?: string;
  gtm?: string;
  plausible?: { src?: string; domain?: string };
};

export function AnalyticsTags() {
  useEffect(() => {
    if (document.querySelector('meta[name="shipsite-environment"]')?.getAttribute("content") === "preview") return;
    const tags = (siteConfig as unknown as { analyticsTags?: Tags }).analyticsTags;
    if (!tags) return;
    const load = (src: string, attrs: Record<string, string> = {}) => {
      const script = document.createElement("script");
      script.async = true;
      script.src = src;
      for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
      document.head.appendChild(script);
    };
    const w = window as typeof window & {
      dataLayer?: unknown[];
      gtag?: (...args: unknown[]) => void;
      clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
    };
    if (tags.ga4) {
      // GA4's stub, as ordinary code: the queue takes the arguments object
      // exactly as the official snippet pushes it.
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () {
        w.dataLayer?.push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4);
      load(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }
    if (tags.clarity) {
      // Clarity's queue stub, as ordinary code; the /tag/<id> loader reads it.
      w.clarity = w.clarity ?? ((...args: unknown[]) => {
        (w.clarity as { q?: unknown[] }).q = (w.clarity as { q?: unknown[] }).q ?? [];
        (w.clarity as { q?: unknown[] }).q?.push(args);
      }) as ((...args: unknown[]) => void) & { q?: unknown[] };
      load(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }
    if (tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      load(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }
    if (tags.cloudflare) {
      load("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }
    if (tags.plausible?.src && tags.plausible?.domain) {
      load(tags.plausible.src, { "data-domain": tags.plausible.domain });
    }
  }, []);
  return null;
}
