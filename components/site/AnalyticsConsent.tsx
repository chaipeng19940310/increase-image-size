"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

/** The visitor's answer to the optional analytics cookies, kept on their device. */
const STORAGE_KEY = "iis-analytics-consent";

type Choice = "granted" | "denied";

export type ConsentStrings = {
  title: string;
  body: string;
  allow: string;
  deny: string;
  granted: string;
  off: string;
  offState: string;
  policy: string;
};

type Props = {
  ga4?: string;
  clarity?: string;
  policyHref: string;
  strings: ConsentStrings;
};

type GtagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

function appendScript(src: string): void {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

function appendInline(code: string): void {
  const script = document.createElement("script");
  script.text = code;
  document.head.appendChild(script);
}

/**
 * The two cookie-storing tags (Google Analytics and Clarity) load only after the
 * visitor allows them here. The cookieless tags (Plausible, the Cloudflare
 * beacon) come from the site config in the header and store nothing.
 */
export default function AnalyticsConsent({ ga4, clarity, policyHref, strings }: Props) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      stored = null;
    }
    if (stored === "granted" || stored === "denied") setChoice(stored);
    setReady(true);
  }, []);

  const enable = useCallback(() => {
    if (loaded.current) return;
    loaded.current = true;
    if (ga4) {
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${ga4}`);
      appendInline(
        `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga4}');`,
      );
    }
    if (clarity) {
      appendScript(`https://www.clarity.ms/tag/${clarity}`);
    }
  }, [ga4, clarity]);

  useEffect(() => {
    if (choice === "granted") enable();
  }, [choice, enable]);

  const decide = (value: Choice) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      /* a browser that refuses storage still gets the tags for this visit */
    }
    setChoice(value);
    if (value === "granted") enable();
  };

  if (!ready) return <div className="consent" data-consent="pending" />;

  if (choice === "granted") {
    return (
      <div className="consent" data-consent="granted">
        <p>{strings.granted}</p>
        <button type="button" className="consent-link" onClick={() => decide("denied")}>
          {strings.off}
        </button>
      </div>
    );
  }

  if (choice === "denied") {
    return (
      <div className="consent" data-consent="denied">
        <p>{strings.offState}</p>
        <button type="button" className="consent-link" onClick={() => decide("granted")}>
          {strings.allow}
        </button>
      </div>
    );
  }

  return (
    <div className="consent" data-consent="ask">
      <p>
        <strong>{strings.title}.</strong> {strings.body}{" "}
        <Link href={policyHref}>{strings.policy}</Link>
      </p>
      <div className="consent-actions">
        <button type="button" className="consent-allow" onClick={() => decide("granted")}>
          {strings.allow}
        </button>
        <button type="button" className="consent-link" onClick={() => decide("denied")}>
          {strings.deny}
        </button>
      </div>
    </div>
  );
}
