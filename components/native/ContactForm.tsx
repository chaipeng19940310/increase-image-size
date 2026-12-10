"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import type { EnglishUiStrings } from "@/lib/ui-strings";

type Props = { strings: EnglishUiStrings["contact"] };

/** The site's contact form: posts to the site's own Worker, which stores the message in D1. */
export function ContactForm({ strings }: Props) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setState("sending");
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? ""),
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
          request_id: crypto.randomUUID(),
        }),
      });
      if (response.ok) {
        setState("sent");
        form.reset();
      } else {
        setState("failed");
      }
    } catch {
      setState("failed");
    }
  }

  const status: Record<typeof state, ReactNode> = {
    idle: "",
    sending: strings.sending,
    sent: strings.sent,
    failed: strings.failed,
  };

  return (
    <form className="contact-form" data-shipsite-contact onSubmit={(event) => void submit(event)}>
      <div className="field">
        <label htmlFor="contact-name">{strings.name}</label>
        <input id="contact-name" name="name" type="text" autoComplete="name" placeholder={strings.namePlaceholder} />
      </div>
      <div className="field">
        <label htmlFor="contact-email">{strings.email}</label>
        <input id="contact-email" name="email" type="email" required autoComplete="email" />
      </div>
      <div className="field">
        <label htmlFor="contact-message">{strings.message}</label>
        <textarea id="contact-message" name="message" rows={6} required />
      </div>
      <button type="submit" className="btn btn--primary" disabled={state === "sending"} aria-busy={state === "sending"}>
        {state === "sending" ? strings.sending : strings.send}
      </button>
      <p className="contact-form__status" data-shipsite-status role="status" aria-live="polite">
        {status[state]}
      </p>
    </form>
  );
}
