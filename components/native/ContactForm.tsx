"use client";

import { useRef, useState } from "react";
import { uiStringsFor } from "@/lib/ui-strings";

type State = { kind: "idle" | "sending" | "ok" | "error"; message: string };

function newRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Fallback: 36-char uuid v4 shape, which is what the Worker validates.
  const hex = "0123456789abcdef";
  let out = "";
  for (let i = 0; i < 36; i += 1) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += "-";
    else if (i === 14) out += "4";
    else out += hex[Math.floor(Math.random() * 16)];
  }
  return out;
}

/** The site's own contact form: posts to this site's Worker, which stores it. */
export function ContactForm() {
  const t = uiStringsFor("en");
  const [state, setState] = useState<State>({ kind: "idle", message: "" });
  // One id per message: a retry after a network error reuses it, so the Worker
  // stores the message once instead of twice.
  const requestId = useRef<string>(newRequestId());

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!email || !message) {
      setState({ kind: "error", message: t.contactMissing });
      return;
    }
    setState({ kind: "sending", message: t.contactSending });
    // A request that never settles would leave the visitor on "Sending…" for
    // ever, so the form gives up on its own and says what to do next.
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request_id: requestId.current,
          email,
          message,
          page: window.location.pathname,
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(String(response.status));
      setState({ kind: "ok", message: t.contactStored });
      form.reset();
      requestId.current = newRequestId();
    } catch {
      setState({ kind: "error", message: t.contactFailed });
    } finally {
      window.clearTimeout(timer);
    }
  }

  return (
    <form className="contact-form" data-shipsite-contact onSubmit={onSubmit} noValidate>
      <label>
        {t.contactEmailLabel}
        <input type="email" name="email" autoComplete="email" required />
        <span className="field-hint">{t.contactEmailHint}</span>
      </label>
      <label>
        {t.contactMessageLabel}
        <textarea name="message" required />
        <span className="field-hint">{t.contactMessageHint}</span>
      </label>
      <button className="ss-primary" type="submit" disabled={state.kind === "sending"}>
        {state.kind === "sending" ? t.contactSending : t.contactSend}
      </button>
      <p
        className={state.kind === "error" ? "contact-status is-error" : "contact-status"}
        data-shipsite-status
        role="status"
        aria-live="polite"
      >
        {state.message}
      </p>
    </form>
  );
}
