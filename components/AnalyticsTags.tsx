"use client";

// The owner's analytics tags, from lib/site-config.json's `analyticsTags`
// (Shipsite keeps that current from the owner's settings, so a later id
// change needs no code change here). Rendered by the root layout as a
// nothing-rendering client component; the tags load in one effect, on the
// production build only (NEXT_PUBLIC_BUILD_ENV=production), never on a
// preview. Every URL below is one of the sanctioned analytics hosts in
// scripts/csp-script-hosts.mjs; Plausible's src is read from the config,
// never written here.

import { useEffect } from "react";
import { isPreviewDeployment, siteConfig } from "@/lib/site-config";

type AnalyticsTags = {
  ga4?: string;
  clarity?: string;
  cloudflare?: string;
  gtm?: string;
  plausible?: { src?: string; domain?: string };
};

type WritableWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
};

function loadScript(src: string, attrs: Record<string, string> = {}) {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  for (const [name, value] of Object.entries(attrs)) {
    script.setAttribute(name, value);
  }
  document.head.appendChild(script);
}

export function AnalyticsTags() {
  useEffect(() => {
    if (isPreviewDeployment()) return;
    const tags = (siteConfig as { analyticsTags?: AnalyticsTags }).analyticsTags;
    if (!tags) return;
    const win = window as WritableWindow;

    if (tags.ga4) {
      win.dataLayer = win.dataLayer || [];
      win.gtag = function gtag() {
        // GA4's loader reads the arguments object, not an array.
        win.dataLayer!.push(arguments);
      };
      win.gtag("js", new Date());
      win.gtag("config", tags.ga4);
      loadScript(`https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`);
    }

    if (tags.clarity) {
      win.clarity =
        win.clarity ||
        function clarity() {
          (win.clarity!.q = win.clarity!.q || []).push(arguments);
        };
      loadScript(`https://www.clarity.ms/tag/${tags.clarity}`);
    }

    if (tags.gtm) {
      win.dataLayer = win.dataLayer || [];
      win.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      loadScript(`https://www.googletagmanager.com/gtm.js?id=${tags.gtm}`);
    }

    if (tags.cloudflare) {
      loadScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    if (tags.plausible?.src) {
      loadScript(tags.plausible.src, {
        ...(tags.plausible.domain ? { "data-domain": tags.plausible.domain } : {}),
      });
    }
  }, []);

  return null;
}
