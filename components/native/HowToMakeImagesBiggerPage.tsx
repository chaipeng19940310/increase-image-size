import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { Faq, SectionProse, Toc, type FaqItem, type Section } from "./ContentBlocks";
import { ToolClosing, ToolLink, splitLead } from "./PageParts";
import type { NativeRouteProps } from "./registry";

/**
 * A guide: the reader came to learn the difference between pixels and file
 * size, so the page is a reading column with its own index on the left and one
 * entrance to the tool, not a second copy of the tool.
 */
export function HowToMakeImagesBiggerPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = (content.sections ?? []) as Section[];
  const faq = (content.faq ?? []) as FaqItem[];
  const [first, rest] = splitLead(content.heroText ?? "");
  const cta = content.ctas?.[0];

  return (
    <>
      <SiteHeader config={config} path={route.path} />
      <main id="main">
        <section className="guide-hero">
          <div className="guide-hero-inner">
            <h1>{content.h1}</h1>
            <p>{first}</p>
            {rest ? <p>{rest}</p> : null}
            <ToolLink cta={cta} />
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
        <Faq items={faq} heading={t.faqHeading} />
        <ToolClosing cta={cta} />
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
