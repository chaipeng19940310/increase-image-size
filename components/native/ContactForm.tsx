"use client";

// The contact form: two fields and a button that posts to the site's own
// Worker, and says in the status line whether the message was stored.
import { useRef, useState, type FormEvent } from "react";
import type { UiStrings } from "@/lib/ui-strings";

export function ContactForm({ ui }: { ui: UiStrings }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");
  const requestId = useRef<string>("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    // One UUID per message the visitor sends: a real retry keeps it, so a
    // repeated submit stores one row and the visitor sees the message was kept.
    if (!requestId.current) {
      requestId.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
              const r = (Math.random() * 16) | 0;
              return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
            });
    }
    setState("sending");
    setMessage(ui.contactSending);
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json", "x-requested-with": "fetch" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
          page: typeof window === "undefined" ? "" : window.location.pathname,
          request_id: requestId.current,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok) throw new Error("refused");
      setState("sent");
      setMessage(ui.contactSent);
      form.reset();
    } catch {
      setState("error");
      setMessage(ui.contactError);
    }
  }

  return (
    <form className="iis-contact-form" data-shipsite-contact="" onSubmit={submit}>
      <label className="iis-field">
        <span>{ui.contactEmail}</span>
        <input className="iis-input" type="email" name="email" required autoComplete="email" placeholder="you@example.com" />
      </label>
      <label className="iis-field">
        <span>{ui.contactMessage}</span>
        <textarea
          className="iis-input iis-textarea"
          name="message"
          rows={6}
          required
          placeholder={ui.contactMessageHint}
        />
      </label>
      <button className="iis-primary" type="submit" aria-busy={state === "sending"} disabled={state === "sending"}>
        {state === "sending" ? ui.contactSendingButton : ui.contactSend}
      </button>
      <p className="iis-form-status" data-shipsite-status="true" role="status" aria-live="polite">
        {message}
      </p>
    </form>
  );
}
