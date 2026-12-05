// The site's one event helper (owner-accounts.md, Events). Every measurement
// goes through track() at the moment the action happens — never fired in a
// batch on page load — and reaches three places:
//   1. window.__shipsiteEvents, the in-page record, on preview and production;
//   2. the analytics platforms the page loads, production builds only, ids
//      read from lib/site-config.json's analyticsTags key (a platform without
//      its key is skipped);
//   3. POST /api/_site/events, this site's own Worker, which keeps the row in
//      the D1 shipsite_events table.
// The site measures in aggregate mode (runtimePrivacy.analytics in
// lib/site-config.json): anonymous counts, no visit id sent, nothing kept in
// the browser.
import { siteConfig } from "./site-config";

type EventProps = Record<string, string | number | boolean>;

declare global {
  interface Window {
    __shipsiteEvents?: Array<{ name: string; path: string; at: string }>;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    plausible?: (name: string, options: { props: EventProps }) => void;
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
  }
}

const analyticsTags = siteConfig.analyticsTags ?? {};
const production = process.env.NEXT_PUBLIC_BUILD_ENV === "production";

function post(name: string, path: string, props: EventProps): void {
  // Aggregate mode: an anonymous count, no visit id (sid stays "").
  const body = JSON.stringify({ name, path, props, sid: "" });
  if (typeof navigator.sendBeacon === "function") {
    navigator.sendBeacon("/api/_site/events", new Blob([body], { type: "application/json" }));
    return;
  }
  void fetch("/api/_site/events", { method: "POST", body, keepalive: true })
    .then((r) => r.body?.cancel())
    .catch(() => {});
}

export function track(name: string, props: EventProps = {}): void {
  if (typeof window === "undefined") return;
  const path = window.location.pathname;
  const at = new Date().toISOString();
  // 1. The in-page record.
  (window.__shipsiteEvents ??= []).push({ name, path, at });
  // 2. The analytics platforms the page loads, production only.
  if (production) {
    try { if (analyticsTags.gtm && window.gtag) window.gtag("event", name, props); } catch { /* measurement never breaks the action */ }
    try { if (analyticsTags.plausible?.src && window.plausible) window.plausible(name, { props }); } catch { /* ditto */ }
    try { if (analyticsTags.clarity && window.clarity) { window.clarity("event", name); window.clarity("set", "funnel_step", name); } } catch { /* ditto */ }
  }
  // 3. The site's own Worker route.
  try { post(name, path, props); } catch { /* ditto */ }
}

// page_view on every page view. entrance:true opens the visit: the referrer is
// empty or on another host, and this navigation is not a reload.
export function pageView(): void {
  if (typeof window === "undefined") return;
  let otherHost = false;
  try { otherHost = document.referrer !== "" && new URL(document.referrer).host !== window.location.host; } catch { otherHost = true; }
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const entrance = (document.referrer === "" || otherHost) && nav?.type !== "reload";
  track("page_view", entrance ? { entrance: true } : {});
}
