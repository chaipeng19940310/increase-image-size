// The pieces every page of this site is written from: the approved copy drawn
// as prose, its sections in the order the content file lists them, the tables
// and figures it carries, the FAQ and the closing action back to the tool.
import type { ReactNode } from "react";
import type { PageContent } from "@/lib/content";

type Item = { title?: string; body?: string };
type TableShape = {
  caption?: string;
  columns?: string[];
  head?: string[];
  headers?: string[];
  rows?: Array<string[] | { cells?: string[] }>;
  lastCheckedAt?: string;
};
type ImageShape = { src?: string; alt?: string; caption?: string; width?: number; height?: number };
export type SectionShape = {
  id: string;
  title?: string;
  body?: string;
  items?: Item[];
  steps?: Item[];
  table?: TableShape;
  image?: ImageShape;
};

/** Inline **bold** and [links](href) inside one approved paragraph. */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={key + "-b" + i}>{m[1]}</strong>);
    else if (m[2] && m[3]) out.push(<a key={key + "-a" + i} href={m[3]}>{m[2]}</a>);
    last = m.index + m[0].length;
    i += 1;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/**
 * Approved copy inside a heading or a label (one line, no paragraph wrapper):
 * the same **bold** and [links](href) reading as RichText gives a paragraph.
 */
export function CopyInline({ text }: { text?: string }) {
  if (!text) return null;
  return <>{inline(text, "i")}</>;
}

export function RichText({ text }: { text?: string }) {
  if (!text) return null;
  const paragraphs = text.split(/\n{2,}/).map((para) => para.trim()).filter(Boolean);
  return (
    <>
      {paragraphs.map((para, i) => (
        <p key={i}>{inline(para, String(i))}</p>
      ))}
    </>
  );
}

function Table({ table }: { table: TableShape }) {
  const head = table.columns ?? table.head ?? table.headers ?? [];
  const rows = (table.rows ?? []).map((row) => (Array.isArray(row) ? row : row.cells ?? []));
  if (!head.length && !rows.length) return null;
  return (
    <div className="iis-table-box" tabIndex={0}>
      <table className="iis-table">
        {table.caption ? <caption>{table.caption}</caption> : null}
        {head.length ? (
          <thead>
            <tr>{head.map((cell, i) => <th key={i} scope="col">{cell}</th>)}</tr>
          </thead>
        ) : null}
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>{row.map((cell, c) => <td key={c}>{inline(cell, r + "-" + c)}</td>)}</tr>
          ))}
        </tbody>
      </table>
      {table.lastCheckedAt ? (
        <p className="iis-note">Checked <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>.</p>
      ) : null}
    </div>
  );
}

function Figure({ image }: { image: ImageShape }) {
  if (!image.src) return null;
  return (
    <figure className="iis-figure">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.src} alt={image.alt ?? ""} width={image.width} height={image.height} loading="lazy" />
      {image.caption ? <figcaption>{image.caption}</figcaption> : null}
    </figure>
  );
}

/** One section of approved copy: heading, lead, items, steps, table, figure. */
export function SectionBody({ section }: { section: SectionShape }) {
  return (
    <section id={"sec-" + section.id} className="iis-block">
      {section.title ? <h2>{section.title}</h2> : null}
      <RichText text={section.body} />
      {section.items?.length ? (
        <ul className="iis-items">
          {section.items.map((item, i) => (
            <li key={i}>
              {item.title ? <strong>{item.title}</strong> : null}
              <RichText text={item.body} />
            </li>
          ))}
        </ul>
      ) : null}
      {section.steps?.length ? (
        <ol className="iis-steps">
          {section.steps.map((step, i) => (
            <li key={i}>
              <h3>{step.title}</h3>
              <RichText text={step.body} />
            </li>
          ))}
        </ol>
      ) : null}
      {section.table ? <Table table={section.table} /> : null}
      {section.image ? <Figure image={section.image} /> : null}
    </section>
  );
}

/** Every section of the page, in the content file's own order. */
export function SectionList({ content, skip = [] }: { content: PageContent; skip?: string[] }) {
  return (
    <>
      {(content.sections ?? [])
        .filter((section) => !skip.includes(section.id))
        .map((section) => (
          <div
            className="iis-band"
            key={section.id}
            id={section.id === "tool" ? undefined : section.id}
          >
            <div className="iis-wrap">
              <SectionBody section={section as unknown as SectionShape} />
            </div>
          </div>
        ))}
    </>
  );
}

/** The page's questions, answered once each. */
export function Faq({ content, heading }: { content: PageContent; heading: string }) {
  if (!content.faq?.length) return null;
  return (
    <div className="iis-band" id="sec-faq">
      <div className="iis-wrap">
        <h2 className="iis-h2">{heading}</h2>
        <div className="iis-faq">
          {content.faq.map((entry, i) => (
            <details key={i} className="iis-faq-item">
              <summary>{entry.question}</summary>
              <div className="iis-faq-body"><RichText text={entry.answer} /></div>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The page's own calls to action, as the content file lists them. */
export function PageCtas({ content }: { content: PageContent }) {
  if (!content.ctas?.length) return null;
  return (
    <p className="iis-page-ctas">
      {content.ctas.map((cta, i) => (
        <a
          key={i}
          className={cta.primary ? "iis-cta" : "iis-cta-quiet"}
          href={cta.href}
          {...(cta.product ? { "data-shipsite-checkout": "", "data-product": cta.product, "data-shipsite-cta": "", "data-shipsite-moment": "page", "data-shipsite-offer": cta.product } : {})}
        >
          {cta.label}
        </a>
      ))}
    </p>
  );
}

/** The page ends at the tool, with the tool's own verb. */
export function ClosingAction({ href, label }: { href: string; label: string }) {
  return (
    <section className="iis-band iis-closing" id="sec-closing">
      <div className="iis-wrap">
        <a className="iis-cta iis-cta-lg" href={href}>{label}</a>
      </div>
    </section>
  );
}
