import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import frozenGuideSections from "@/lib/bigger-guide-sections.json";
import { uiStringsFor } from "@/lib/ui-strings";
import { RichText, Toc, type Section, type SectionItem } from "./ContentBlocks";
import type { NativeRouteProps } from "./registry";

function paragraphs(text?: string) {
  if (!text) return null;
  return text
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk, index) => (
      <p key={index}>
        <RichText text={chunk} />
      </p>
    ));
}

function SectionBody({ section }: { section: Section }) {
  return (
    <section id={section.id} className="prose-section">
      <h2 id={section.headingId}>{section.title}</h2>
      {paragraphs(section.body)}
      {section.steps?.length ? (
        <ol className="step-list">
          {section.steps.map((step: SectionItem, index: number) => (
            <li key={step.title} className="step">
              <span className="step-num" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3>{step.title}</h3>
                {paragraphs(step.body)}
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      {section.items?.length ? (
        <ul className="prose-items">
          {section.items.map((item: SectionItem) => (
            <li key={item.title}>
              <h3 id={item.anchor}>{item.title}</h3>
              {paragraphs(item.body)}
            </li>
          ))}
        </ul>
      ) : null}
      {section.table ? (
        <div className="ss-scroll">
          <table>
            {section.table.caption ? <caption>{section.table.caption}</caption> : null}
            <thead>
              <tr>
                {(section.table.columns ?? section.table.head ?? []).map((header) => (
                  <th key={header} scope="col">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(section.table.rows ?? []).map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {(Array.isArray(row) ? row : row.cells).map((cell, cellIndex) => (
                    <td key={cellIndex}>
                      <RichText text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

/**
 * Image-size guide: the same guide shell and reading components as the KB guide,
 * rendering the page's own sections first, then the preserved guide sections,
 * with copy rendered verbatim (no tool embedded on this content page).
 */
export function HowToMakeImagesBiggerPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections: Section[] = [
    ...((content.sections ?? []) as Section[]),
    ...(frozenGuideSections as Section[]),
  ];
  const cta = content.ctas?.[0];
  const faqItems = (sections.find((section) => section.id === "faq-back-to-tool")?.items ?? [])
    .filter((item) => item.title && item.body);
  const faqJsonLd = faqItems.length ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.title,
      acceptedAnswer: { "@type": "Answer", text: item.body },
    })),
  } : null;

  return (
    <>
      {faqJsonLd ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      ) : null}
      <SiteHeader config={config} path={route.path} />
      <main id="main">
        <section className="guide-hero" id="top">
          <div className="guide-hero-inner">
            <h1>{content.h1}</h1>
            {paragraphs(content.heroText)}
            {cta ? (
              <p>
                <Link className="ss-primary" href={cta.href}>
                  {cta.label}
                </Link>
              </p>
            ) : null}
          </div>
        </section>
        <div className="wrap guide-layout guide-main">
          <Toc sections={sections} heading={t.onThisPage} />
          <div className="guide-body">
            {sections.map((section) => (
              <SectionBody key={section.id} section={section} />
            ))}
            <p>
              If a form sets a minimum file size rather than a pixel size, you can{" "}
              <Link href="/increase-image-size-in-kb/">increase image size in kb</Link>{" "}
              directly.
            </p>
          </div>
        </div>
        <section className="band" id="related-guides">
          <div>
            <p>
              Need to increase a specific side instead of total pixels? Read the guide to{" "}
              <Link href="/increase-resolution-of-image/">increasing image resolution</Link> or follow our guide to{" "}
              <Link href="/increase-image-size-in-kb/">increase image size in kb</Link> when a
              form sets a file-size minimum.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
