import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { Faq, FaqFigure, SectionProse, Toc, type FaqItem, type Section } from "./ContentBlocks";
import { ImageSizeTool } from "./RouteClients";
import { ToolClosing, splitLead } from "./PageParts";
import type { NativeRouteProps } from "./registry";

/**
 * The KB entrance: upload forms ask for a minimum file weight, so this page
 * leads with the targets and their table, then hands the visitor to the tool.
 */
export function IncreaseImageSizeInKbPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = (content.sections ?? []) as Section[];
  const faq = (content.faq ?? []) as FaqItem[];
  const [first, rest] = splitLead(content.heroText ?? "");
  const cta = content.ctas?.[0];
  const firstSection = sections[0];

  return (
    <>
      <SiteHeader config={config} path={route.path} />
      <main id="main">
        <section className="guide-hero kb-hero" id="tool">
          <div className="guide-hero-inner">
            <h1>{content.h1}</h1>
            <p>{first}</p>
            <ImageSizeTool strings={t} />
            {rest ? <p className="iis-hero-rest">{rest}</p> : null}
          </div>
        </section>
        <div className="wrap guide-layout guide-main">
          <Toc sections={sections} heading={t.onThisPage} />
          <div className="guide-body">
            {firstSection ? <SectionProse key={firstSection.id} section={firstSection} /> : null}
            {sections.slice(1).map((section) => (
              <SectionProse key={section.id} section={section} />
            ))}
            <p>
              If the job is the picture itself — a bigger image whose pixels stay sharp at the
              new size — the guide to <Link href="/image-enlarger-without-losing-quality/">
              enlarging an image without losing quality</Link> covers the pixel side this page
              only touches in passing.
            </p>
          </div>
        </div>
        <Faq items={faq} heading={t.faqHeading} figure={<FaqFigure />} />
        <ToolClosing cta={cta} />
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
