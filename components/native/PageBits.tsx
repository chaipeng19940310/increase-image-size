import { Fragment } from "react";

import type { PageCta, PageSection, PageTable } from "@/lib/content";

// Inline link text in approved copy, e.g. "[privacy page](/privacy/)".
const MARKDOWN_LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

export function MdText({ text }: { text: string }) {
  const paragraphs = String(text ?? "").split(/\n\n+/).filter(Boolean);
  return (
    <>
      {paragraphs.map((para, i) => (
        <p key={i}>
          {Array.from(para.matchAll(MARKDOWN_LINK)).length === 0
            ? para
            : mdRuns(para)}
        </p>
      ))}
    </>
  );
}

function mdRuns(para: string) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of para.matchAll(MARKDOWN_LINK)) {
    const start = m.index ?? 0;
    if (start > last) out.push(para.slice(last, start));
    out.push(
      <a key={start} href={m[2]} className="prose-link">
        {m[1]}
      </a>,
    );
    last = start + m[0].length;
  }
  if (last < para.length) out.push(para.slice(last));
  return out;
}

export function TableBlock({ table }: { table: PageTable }) {
  return (
    <div className="table-wrap">
      <table className="table-checked">
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>
            {table.columns.map((c) => (
              <th key={c} scope="col">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={i}>
              {r.cells.map((c, j) =>
                j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>,
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {table.lastCheckedAt ? (
        <p className="table-note">
          Checked <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
        </p>
      ) : null}
    </div>
  );
}

export function Sections({ sections }: { sections: PageSection[] }) {
  return (
    <>
      {sections.map((s) => (
        <section key={s.id} id={s.id} className="page-sec">
          <h2>{s.title}</h2>
          {s.body ? <div className="page-sec-body"><MdText text={s.body} /></div> : null}
          {s.items?.length ? (
            <div className="page-items">
              {s.items.map((i) => (
                <div key={i.title} className="page-item">
                  <h3>{i.title}</h3>
                  <MdText text={i.body} />
                </div>
              ))}
            </div>
          ) : null}
          {s.steps?.length ? (
            <ol className="page-steps">
              {s.steps.map((st) => (
                <li key={st.title}>
                  <h3>{st.title}</h3>
                  <MdText text={st.body} />
                </li>
              ))}
            </ol>
          ) : null}
          {s.table ? <TableBlock table={s.table} /> : null}
          {s.image ? (
            <figure className="page-figure">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.image.src} alt={s.image.alt} />
              {s.image.caption ? <figcaption>{s.image.caption}</figcaption> : null}
            </figure>
          ) : null}
        </section>
      ))}
    </>
  );
}

export function Faq({ items, title }: { items: { question: string; answer: string }[]; title: string }) {
  return (
    <section className="faq page-sec" id="faq">
      <h2>{title}</h2>
      <div className="faq-list">
        {items.map((i) => (
          <details key={i.question}>
            <summary>{i.question}</summary>
            <div><MdText text={i.answer} /></div>
          </details>
        ))}
      </div>
    </section>
  );
}

// A page's contract CTAs. A CTA naming the current route is the tool itself on
// the home page (anchor to #tool); a checkout CTA points at the site's own
// checkout route for its product.
export function CtaLink({ cta, routePath }: { cta: PageCta; routePath: string }) {
  const isCheckout = cta.action === "checkout" && cta.product;
  const href = isCheckout
    ? `/api/pay/checkout?plan=${cta.product}`
    : cta.href === routePath && cta.primary
      ? "#tool"
      : cta.href;
  return (
    <a
      className={cta.primary ? "btn-primary" : "btn-secondary"}
      href={href}
      {...(isCheckout
        ? { "data-shipsite-checkout": true, "data-product": cta.product }
        : {})}
    >
      {cta.label}
    </a>
  );
}
