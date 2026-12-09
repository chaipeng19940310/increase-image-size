"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { rich } from "@/components/native/rich";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig } from "@/lib/site-config";
import content from "@/content/contact.json";

const t = uiStringsFor(siteConfig.language);

export default function ContactPage() {
  const [status, setStatus] = useState(t.contactIdle);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus(t.contactSending);
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
          request_id: crypto.randomUUID(),
        }),
      });
      if (response.ok) {
        setStatus(t.contactStored);
        form.reset();
      } else {
        setStatus(response.status === 429 ? t.contactTooMany : t.contactFailed);
      }
    } catch {
      setStatus(t.contactFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/contact/" />
      <main id="main">
        <header className="page-hero">
          <div className="container narrow">
            <h1>{content.h1}</h1>
            <p className="lede">{renderCopy(content.heroText)}</p>
          </div>
        </header>

        <Section id="message" title={content.sections[0].title} lead={rich(content.sections[0].body, "message")}>
          <form data-shipsite-contact className="contact-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="contact-email">{t.contactEmailLabel}</label>
              <input id="contact-email" name="email" type="email" required placeholder="you@example.com" />
            </div>
            <div className="field">
              <label htmlFor="contact-message">{t.contactMessageLabel}</label>
              <textarea id="contact-message" name="message" rows={7} required placeholder={t.contactPlaceholder} />
            </div>
            <button className="btn btn-primary" type="submit" disabled={busy} aria-busy={busy}>
              {t.contactSend}
            </button>
            <p data-shipsite-status role="status" aria-live="polite" className="form-status">
              {status}
            </p>
          </form>
        </Section>

        {content.sections.slice(1).map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={rich(section.body, section.id)} />
        ))}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
