import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ImageSizeTool from "./ImageSizeTool";
import { Faq, Sections, type FaqItem, type Section } from "./ContentBlocks";
import { ToolClosing, splitLead } from "./PageParts";
import type { NativeRouteProps } from "./registry";

/**
 * The pixel-resolution entrance to the same tool. A visitor here searched for
 * "increase resolution", so the first screen says pixels first and the KB
 * target stays in the tool's optional field.
 */
export function IncreaseResolutionOfImagePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = (content.sections ?? []) as Section[];
  const faq = (content.faq ?? []) as FaqItem[];
  const [first, rest] = splitLead(content.heroText ?? "");
  const cta = content.ctas?.[0];

  return (
    <>
      <SiteHeader config={config} path={route.path} />
      <main id="main">
        <section className="ss-hero" id="tool" aria-labelledby="tool-title">
          <div className="ss-hero-inner">
            <div className="ss-hero-head">
              <h1 id="tool-title">{content.h1}</h1>
              <p className="ss-hero-lead">{first}</p>
            </div>
            <div className="tool-panel">
              <ImageSizeTool strings={t} />
            </div>
            {rest ? <p className="hero-tail">{rest}</p> : null}
          </div>
        </section>
        <Sections sections={sections} />
        <Faq items={faq} heading={t.faqHeading} />
        <ToolClosing cta={cta} />
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
