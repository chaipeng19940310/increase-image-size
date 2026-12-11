"use client";

import { useEffect } from "react";
import siteConfig from "../lib/site-config.json";

type Clarity = ((...args: unknown[]) => void) & { q?: IArguments[] };
type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: Clarity;
};
type Tags = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: { src: string; domain: string };
};

let installed = false;

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production" || installed) return;
    if (document.querySelector('meta[name="shipsite-environment"][content="preview"]')) return;
    const tags = (siteConfig as { analyticsTags?: Tags }).analyticsTags;
    if (!tags) return;
    installed = true;

    const { ga4, clarity, gtm, cloudflare, plausible } = tags;
    const analyticsWindow: AnalyticsWindow = window;
    function appendScript(src: string, attribute?: [string, string]) {
      const script = document.createElement("script");
      script.async = true;
      script.src = src;
      if (attribute) script.setAttribute(...attribute);
      document.head.appendChild(script);
    }

    if (ga4) {
      const dataLayer = (analyticsWindow.dataLayer ||= []);
      analyticsWindow.gtag = function () {
        dataLayer.push(arguments);
      };
      analyticsWindow.gtag("js", new Date());
      analyticsWindow.gtag("config", ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
    }
    if (clarity) {
      const clarityQueue: Clarity = function () {
        (clarityQueue.q ||= []).push(arguments);
      };
      analyticsWindow.clarity ||= clarityQueue;
      appendScript(`https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`);
    }
    if (gtm) {
      (analyticsWindow.dataLayer ||= []).push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
    }
    if (cloudflare) {
      appendScript("https://static.cloudflareinsights.com/beacon.min.js", ["data-cf-beacon", JSON.stringify({ token: cloudflare })]);
    }
    if (plausible?.src && plausible.domain) {
      appendScript(plausible.src, ["data-domain", plausible.domain]);
    }
  }, []);

  return null;
}
