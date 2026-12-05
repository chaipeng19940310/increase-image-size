'use client';
// The site's measurement mounts (owner-accounts.md, Events and Analytics).
// SiteEvents reports page_view on every page view; PriceView reports
// price_view where the pricing page shows its plans; AnalyticsTags loads, on
// production builds only, the analytics platforms the owner configured. Every
// report goes through the one helper in lib/events.ts.
import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";
import { pageView, track } from "@/lib/events";

export function SiteEvents() {
  useEffect(() => { pageView(); }, []);
  return null;
}

export function PriceView() {
  useEffect(() => { track("price_view", { where: "page" }); }, []);
  return null;
}

export function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = siteConfig.analyticsTags ?? {};
    const append = (attrs: Record<string, string>) => {
      const script = document.createElement("script");
      script.async = true;
      for (const [key, value] of Object.entries(attrs)) script.setAttribute(key, value);
      document.head.appendChild(script);
    };
    if (tags.ga4 || tags.gtm) {
      window.dataLayer = window.dataLayer ?? [];
      window.gtag = window.gtag ?? ((...args: unknown[]) => { window.dataLayer?.push(args); });
    }
    if (tags.ga4) {
      window.gtag?.("js", new Date());
      window.gtag?.("config", tags.ga4);
      append({ src: `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}` });
    }
    if (tags.gtm) append({ src: `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}` });
    if (tags.clarity) {
      const queue: unknown[][] = [];
      const clarity = ((...args: unknown[]) => { queue.push(args); }) as NonNullable<Window["clarity"]>;
      clarity.q = queue;
      window.clarity = window.clarity ?? clarity;
      append({ src: `https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}` });
    }
    if (tags.cloudflare) append({ src: "https://static.cloudflareinsights.com/beacon.min.js", "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }) });
    if (tags.plausible?.src) append({ src: tags.plausible.src, ...(tags.plausible.domain ? { "data-domain": tags.plausible.domain } : {}) });
  }, []);
  return null;
}
