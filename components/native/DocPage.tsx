// A written page: a policy or a guide. Its visitor came to read one answer and
// find the tool when they need it, so the page is an index beside the text and
// one line into the tool at the end.
import type { PageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { ClosingAction, CopyInline, Faq, RichText, SectionBody, type SectionShape } from "./PageParts";

type Props = {
  content: PageContent;
  current: string;
  closingHref: string;
  closingLabel: string;
  indexLabel?: string;
  updated?: string;
};

function slugOf(section: SectionShape): string {
  return "sec-" + section.id;
}

export function DocPage({ content, current, closingHref, closingLabel, indexLabel, updated }: Props) {
  const ui = uiStringsFor("en");
  const sections = (content.sections ?? []) as unknown as SectionShape[];
  const date = updated;
  return (
    <>
      <SiteHeader config={siteConfig} current={current} />
      <main id="main">
        <section className="iis-doc-head">
          <div className="iis-wrap">
            <h1 className="iis-h1 iis-doc-title"><CopyInline text={content.h1} /></h1>
            <p className="iis-lead iis-doc-lead"><CopyInline text={content.heroText} /></p>
            {date ? (
              <p className="iis-note">
                {ui.lastUpdated} <time dateTime={date}>{date}</time>
              </p>
            ) : null}
          </div>
        </section>
        <div className="iis-doc">
          <div className="iis-wrap iis-doc-grid">
            <nav className="iis-doc-index" aria-label={indexLabel ?? ui.onThisPage}>
              <ol>
                {sections.map((section) => (
                  <li key={section.id}>
                    <a href={"#" + slugOf(section)}>{section.title ?? section.id}</a>
                  </li>
                ))}
                {content.faq?.length ? <li><a href="#sec-faq">{ui.questions}</a></li> : null}
              </ol>
            </nav>
            <div className="iis-doc-body">
              {sections.map((section) => (
                <SectionBody key={section.id} section={section} />
              ))}
              <Faq content={content} heading={ui.questions} />
              {content.ctas?.length ? (
                <p className="iis-doc-links">
                  {content.ctas.map((cta, i) => (
                    <a key={i} className="iis-link" href={cta.href}>{cta.label}</a>
                  ))}
                </p>
              ) : null}
            </div>
          </div>
        </div>
        <ClosingAction href={closingHref} label={closingLabel} />
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

/** A written page's opening line for the reader who only wants the tool. */
export function ToolLine({ href, label }: { href: string; label: string }) {
  return (
    <p className="iis-tool-line">
      <a className="iis-cta" href={href}>{label}</a>
    </p>
  );
}

export function DocLead({ text }: { text?: string }) {
  return <div className="iis-lead"><RichText text={text} /></div>;
}
