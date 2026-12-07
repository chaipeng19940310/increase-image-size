import type { ReactNode } from "react";
import { Container, Section, Points, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";

export type Nav = { label: string; href: string };
export type SecItem = { title?: string; body?: string };
export type SecTable = {
  caption?: string;
  columns?: string[];
  rows?: { cells?: string[] }[];
  lastCheckedAt?: string;
};
export type Sec = {
  id?: string;
  title?: string;
  body?: string;
  items?: SecItem[];
  steps?: SecItem[];
  table?: SecTable;
};
export type PageDoc = {
  title: string;
  description?: string;
  h1?: string;
  heroText?: string;
  hero?: {
    src?: string;
    alt?: string;
    caption?: string;
    credit?: string;
    sourceUrl?: string;
    width?: number;
    height?: number;
  };
  ctas?: { label: string; href: string; primary?: boolean }[];
  sections: Sec[];
  faq?: { question: string; answer: string }[];
};
export type PageConfig = {
  language: string;
  brandName: string;
  brandLogo: string | null;
  nav: Nav[];
  footerGroups: { title: string; links: Nav[] }[];
  footerNote: string | null;
};

type ShellProps = { config: PageConfig; current?: string; children: ReactNode };

/** Approved copy may carry [label](href) links; render them as anchors, never as literal text. */
export function renderCopy(text: string): ReactNode {
  const parts = text.split(/\[([^\]]+)\]\(([^)]+)\)/g);
  if (parts.length === 1) return text;
  const nodes: ReactNode[] = [];
  for (let i = 0; i < parts.length; i += 3) {
    if (parts[i]) nodes.push(parts[i]);
    if (parts[i + 1] !== undefined) nodes.push(<a key={i} href={parts[i + 2]}>{parts[i + 1]}</a>);
  }
  return nodes;
}

/** Skip link, header, main, footer — the frame every page of this site shares. */
export function PageShell({ config, current, children }: ShellProps) {
  const strings = uiStringsFor(config.language);
  const chrome = strings.chrome as Record<string, string>;
  return (
    <>
      <a className="skip-link" href="#main">
        {chrome.skip ?? "Skip to content"}
      </a>
      <SiteHeader
        nav={config.nav}
        brandName={config.brandName}
        brandLogo={config.brandLogo}
        current={current}
        labels={strings.chrome}
      />
      <main id="main">{children}</main>
      <SiteFooter groups={config.footerGroups} note={config.footerNote} brandName={config.brandName} />
    </>
  );
}

/** The page's first screen above the tool: the h1 and one sentence, optional picture beside. */
export function PageHero({ doc }: { doc: PageDoc }) {
  return (
    <Container className="page-hero">
      <div className="page-hero__text">
        <h1>{doc.h1}</h1>
        <p>{renderCopy(doc.heroText ?? "")}</p>
        {doc.ctas?.length ? (
          <div className="page-hero__ctas">
            {doc.ctas.map((cta) => (
              <a key={cta.href + cta.label} href={cta.href} className={cta.primary ? "btn btn--primary" : "quiet-link"}>
                {cta.label}
              </a>
            ))}
          </div>
        ) : null}
      </div>
      {doc.hero?.src ? (
        <figure className="page-hero__figure">
          <img src={doc.hero.src} alt={doc.hero.alt ?? ""} width={doc.hero.width} height={doc.hero.height} loading="eager" />
          {doc.hero.caption ? (
            <figcaption>
              {doc.hero.caption}
              {doc.hero.credit && doc.hero.sourceUrl ? (
                <>
                  {" "}
                  <a href={doc.hero.sourceUrl} rel="license">
                    {doc.hero.credit}
                  </a>
                </>
              ) : null}
            </figcaption>
          ) : null}
        </figure>
      ) : null}
    </Container>
  );
}

function DataTable({ table }: { table: SecTable }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        {table.caption ? <caption>{table.caption}</caption> : null}
        {table.columns?.length ? (
          <thead>
            <tr>
              <th scope="col" />
              {table.columns.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {(table.rows ?? []).map((row, index) => (
            <tr key={index}>
              {(row.cells ?? []).map((cell, cellIndex) =>
                cellIndex === 0 ? <th key={cellIndex} scope="row">{cell}</th> : <td key={cellIndex}>{cell}</td>,
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {table.lastCheckedAt ? (
        <p className="table-note">
          Checked{" "}
          <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
        </p>
      ) : null}
    </div>
  );
}

/** The page's approved sections, in the content array's order. */
export function ContentSections({ sections, skipIds = [] }: { sections: Sec[]; skipIds?: string[] }) {
  return (
    <>
      {sections
        .filter((section) => !skipIds.includes(section.id ?? ""))
        .map((section) => (
          <Section key={section.id} id={section.id} title={section.title}>
            {section.body ? <p>{renderCopy(section.body)}</p> : null}
            {section.steps?.length ? (
              <Points
                ordered
                items={section.steps.map((step, index) => ({ title: step.title, text: renderCopy(step.body ?? ""), key: `s${index}` }))}
              />
            ) : null}
            {section.items?.length ? (
              <Points
                items={section.items.map((item, index) => ({ title: item.title, text: renderCopy(item.body ?? ""), key: `i${index}` }))}
              />
            ) : null}
            {section.table ? <DataTable table={section.table} /> : null}
          </Section>
        ))}
    </>
  );
}

/** The page-level questions and answers, under the sections. */
export function Faq({ faq, id = "faq", title = "Questions" }: { faq?: { question: string; answer: string }[]; id?: string; title?: string }) {
  if (!faq?.length) return null;
  return (
    <Section id={id} title={title} band>
      <div className="faq-list">
        {faq.map((item) => (
          <div key={item.question} className="faq-item">
            <h3>{item.question}</h3>
            <p>{renderCopy(item.answer)}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

/** The page's end: one line of approved copy and its action back to the tool. */
export function ToolClosing({ doc }: { doc: PageDoc }) {
  const cta = doc.ctas?.find((item) => item.primary) ?? doc.ctas?.[0];
  if (!cta) return null;
  const last = doc.sections[doc.sections.length - 1];
  return (
    <Closing
      id="closing"
      title={last?.title ?? cta.label}
      action={
        <a className="btn btn--primary" href={cta.href}>
          {cta.label}
        </a>
      }
    />
  );
}
