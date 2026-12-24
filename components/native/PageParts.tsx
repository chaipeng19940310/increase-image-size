import Link from "next/link";
import type { ReactNode } from "react";
import type { PageCta } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";

/** The one closing action on a page: back to this page's tool. */
export function ToolClosing({
  cta,
  anchor = "#tool",
  title,
  body,
}: {
  cta?: PageCta;
  anchor?: string;
  /** The page's own closing section carries the band's words. */
  title?: string;
  body?: ReactNode;
}) {
  const t = uiStringsFor("en");
  return (
    <section className="closing" aria-labelledby="closing-title">
      <div className="closing-inner">
        <div>
          <h2 id="closing-title">{title ?? cta?.label ?? t.closingTitle}</h2>
          {body ?? <p>{t.closingBody}</p>}
        </div>
        <a className="ss-primary" href={anchor}>
          {cta?.label ?? t.closingCta}
        </a>
      </div>
    </section>
  );
}

/** A first sentence for the first screen and the rest kept for below it. */
export function splitLead(text: string): [string, string] {
  const value = (text || "").trim();
  const match = /^(.+?[.!?])\s+(.*)$/.exec(value);
  if (!match) return [value, ""];
  return [match[1], match[2]];
}

export function ToolLink({ cta }: { cta?: PageCta }) {
  if (!cta) return null;
  if (cta.href.startsWith("#")) {
    return (
      <a className="guide-tool-link" href={cta.href}>
        {cta.label}
      </a>
    );
  }
  return (
    <Link className="guide-tool-link" href={cta.href}>
      {cta.label}
    </Link>
  );
}
