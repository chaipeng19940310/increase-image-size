import Link from "next/link";
import type { ReactNode } from "react";

export type SectionItem = { anchor?: string; title: string; body?: string };
export type SectionTableRow = string[] | { cells: string[] };
export type SectionTable = {
  caption?: string;
  columns?: string[];
  head?: string[];
  rows?: SectionTableRow[];
  lastCheckedAt?: string;
};
export type SectionImage = { src: string; alt: string; caption?: string };
export type Section = {
  headingId?: string;
  id: string;
  title: string;
  body?: string;
  items?: SectionItem[];
  steps?: SectionItem[];
  table?: SectionTable;
  image?: SectionImage;
  lastCheckedAt?: string;
};
export type FaqItem = { question: string; answer: string };

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Approved copy carries markdown links; render them as links, nothing else. */
export function RichText({ text }: { text: string }): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  LINK.lastIndex = 0;
  while ((match = LINK.exec(text)) !== null) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const [, label, href] = match;
    out.push(
      href.startsWith("/") ? (
        <Link key={`${href}-${match.index}`} href={href}>
          {label}
        </Link>
      ) : (
        <a key={`${href}-${match.index}`} href={href} rel="noopener noreferrer">
          {label}
        </a>
      ),
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

function SectionTableBlock({ table }: { table: SectionTable }) {
  const head = table.columns ?? table.head ?? [];
  const rows = (table.rows ?? []).map((row) => (Array.isArray(row) ? row : row.cells ?? []));
  if (!rows.length) return null;
  return (
    <div className="table-box ss-scroll">
      <table className="data-table">
        {table.caption ? <caption>{table.caption}</caption> : null}
        {head.length ? (
          <thead>
            <tr>
              {head.map((cell) => (
                <th key={cell} scope="col" style={cell === "Output format" ? { whiteSpace: "nowrap" } : undefined}>
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, cellIndex) =>
                cellIndex === 0 ? (
                  <th key={cellIndex} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={cellIndex}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One section of the approved copy: title, lede, then steps, items or a table. */
export function SectionBlock({ section, index, headingId, leadWithHeading }: { leadWithHeading?: boolean; section: Section; index: number; headingId?: string }) {
  const lead = section.body ? <p className="lede"><RichText text={section.body} /></p> : null;
  const rows = leadWithHeading ? section.steps ?? section.items : undefined;
  if (rows?.length) {
    return (
      <section className={`band${index % 2 === 1 ? " band-alt" : ""}`} id={section.id}>
        <div className={index % 2 ? "wrap ss-stack" : "ss-stack"}>
          <div className="section-head section-body">
            <h2 id={headingId}>{section.title}</h2>
            {lead}
          </div>
          <div className="ss-scroll">
            <table className="data-table" aria-label={section.title}>
              <tbody>
                {rows.map(({ title, body }) => (
                  <tr key={title}>
                    <th scope="row">{title}</th>
                    <td>
                      {body?.startsWith("A portal can set both") ? (
                        <ul>
                          {body.split(/(?<=\.) /).map(sentence => <li key={sentence}>{sentence}</li>)}
                        </ul>
                      ) : body ? <RichText text={body} /> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className={`band${index % 2 === 1 ? " band-alt" : ""}`} id={section.id}>
      <div className={section.id === "what-it-returns" ? "wrap ss-stack" : leadWithHeading && index % 2 === 0 ? "section-grid" : "wrap section-grid"}>
        <div className={leadWithHeading ? "section-head section-body" : "section-head"}>
          <h2 id={headingId}>{section.title}</h2>
          {leadWithHeading && lead}
        </div>
        <div className="section-body">
          {!leadWithHeading && lead}
          {section.steps?.length ? (
            <ol className="step-list">
              {section.steps.map((step, stepIndex) => (
                <li key={step.title} className="step">
                  <span className="step-num" aria-hidden="true">
                    {stepIndex + 1}
                  </span>
                  <div>
                    <h3>{step.title}</h3>
                    {step.body ? (
                      <p>
                        <RichText text={step.body} />
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          ) : null}
          {section.items?.length ? (
            <ul className="point-list">
              {section.items.map((item) => (
                <li key={item.title}>
                  <h3>{item.title}</h3>
                  {item.body ? (
                    <p>
                      <RichText text={item.body} />
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {section.table ? (
            <>
              <SectionTableBlock table={section.table} />
              {section.lastCheckedAt ?? section.table?.lastCheckedAt ? (
                <p className="table-date">
                  Checked{" "}
                  <time dateTime={(section.lastCheckedAt ?? section.table?.lastCheckedAt) as string}>
                    {section.lastCheckedAt ?? section.table?.lastCheckedAt}
                  </time>
                </p>
              ) : null}
            </>
          ) : null}
          {section.image ? (
            <figure className="section-figure">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={section.image.src} alt={section.image.alt} loading="lazy" width={1200} height={800} />
              {section.image.caption ? <figcaption>{section.image.caption}</figcaption> : null}
            </figure>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** The same section without the full-width band: for guide and legal columns. */
export function SectionProse({ section }: { section: Section }) {
  return (
    <section id={section.id} className="prose-section">
      <h2 id={section.headingId}>{section.title}</h2>
      {section.body ? (
        <p>
          <RichText text={section.body} />
        </p>
      ) : null}
      {section.steps?.length ? (
        <ol className="step-list">
          {section.steps.map((step, stepIndex) => (
            <li key={step.title} className="step">
              <span className="step-num" aria-hidden="true">
                {stepIndex + 1}
              </span>
              <div>
                <h3>{step.title}</h3>
                {step.body ? (
                  <p>
                    <RichText text={step.body} />
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      {section.items?.length ? (
        <ul className="prose-items">
          {section.items.map((item) => (
            <li key={item.title}>
              <h3 id={item.anchor}>{item.title}</h3>
              {item.body ? (
                <p>
                  <RichText text={item.body} />
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {section.table ? (
        <>
          <SectionTableBlock table={section.table} />
          {section.lastCheckedAt ?? section.table?.lastCheckedAt ? (
          <p className="table-date">
            Checked{" "}
            <time dateTime={(section.lastCheckedAt ?? section.table?.lastCheckedAt) as string}>
              {section.lastCheckedAt ?? section.table?.lastCheckedAt}
            </time>
          </p>
        ) : null}
        </>
      ) : null}
      {section.image ? (
        <figure className="section-figure">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={section.image.src} alt={section.image.alt} loading="lazy" width={1200} height={800} />
          {section.image.caption ? <figcaption>{section.image.caption}</figcaption> : null}
        </figure>
      ) : null}
    </section>
  );
}

/** A sticky table of contents built from the sections this page renders. */
export function Toc({ sections, heading }: { sections: Section[]; heading: string }) {
  if (!sections.length) return null;
  return (
    <nav className="toc" aria-label={heading}>
      <p>{heading}</p>
      {sections.map((section) => (
        <a key={section.id} href={`#${section.id}`}>
          {section.title}
        </a>
      ))}
    </nav>
  );
}

export function Sections({ sections, headingIds, leadWithHeading }: { leadWithHeading?: boolean; sections: Section[]; headingIds?: Record<string, string> }) {
  return (
    <>
      {sections.map((section, index) => (
        <SectionBlock leadWithHeading={leadWithHeading} key={section.id} section={section} index={index} headingId={headingIds?.[section.id]} />
      ))}
    </>
  );
}

export function Faq({ items, heading, headingId }: { items: FaqItem[]; heading: string; headingId?: string }) {
  if (!items?.length) return null;
  return (
    <section className="band band-alt" id="faq">
      <div className="wrap section-grid">
        <div className="section-head">
          <h2 id={headingId}>{heading}</h2>
        </div>
        <div className="section-body">
          <div className="faq-list">
            {items.map((entry) => (
              <details className="faq-item" key={entry.question}>
                <summary>{entry.question}</summary>
                <p>
                  <RichText text={entry.answer} />
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
