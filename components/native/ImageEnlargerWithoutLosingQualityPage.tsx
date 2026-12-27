import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { Faq, FaqFigure, RichText, SectionProse, Toc, type FaqItem, type Section } from "./ContentBlocks";
import type { NativeRouteProps } from "./registry";

/**
 * Content guide (no tool of its own) in the KB guide's family: the same header,
 * footer and section system, a hero that names both jobs (pixels here, bytes on
 * the KB page), a table of contents, prose sections, the FAQ, and one closing
 * action back to the tool on the home page.
 */
export function ImageEnlargerWithoutLosingQualityPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = (content.sections ?? []) as Section[];
  const faq = (content.faq ?? []) as FaqItem[];
  const ctas = content.ctas ?? [];
  const primaryCta = ctas[0];
  const secondaryCta = ctas[1];

  return (
    <>
      <SiteHeader config={config} path={route.path} />
      <main id="main">
        <section className="guide-hero" aria-labelledby="enlarger-quality-title">
          <div className="guide-hero-inner">
            <h1 id="enlarger-quality-title">{content.h1}</h1>
            {route.lastModified ? (
              <p className="table-date">Last updated <time dateTime={route.lastModified}>{new Date(route.lastModified).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })}</time></p>
            ) : null}
            <p>
              <RichText text={String(content.heroText ?? "")} />
            </p>
            {primaryCta ? (
              <p>
                <a className="ss-primary" href={primaryCta.href}>
                  {primaryCta.label}
                </a>
              </p>
            ) : null}
            {secondaryCta ? (
              <p>
                <Link href={secondaryCta.href}>{secondaryCta.label}</Link>
              </p>
            ) : null}
          </div>
        </section>
        <div className="wrap guide-layout guide-main">
          <Toc sections={sections} heading={t.onThisPage} />
          <div className="guide-body">
            {sections.map((section) => (
              <SectionProse key={section.id} section={section} />
            ))}
          </div>
        </div>
        <Faq items={faq} heading={t.faqHeading} figure={<FaqFigure />} />
        <section className="closing" aria-labelledby="closing-title">
          <div className="closing-inner">
            <div>
              <h2 id="closing-title">{primaryCta?.label}</h2>
              <p>{t.closingBody}</p>
            </div>
            <a className="ss-primary" href={primaryCta?.href ?? "/"}>
              {t.closingCta}
            </a>
          </div>
        </section>
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
