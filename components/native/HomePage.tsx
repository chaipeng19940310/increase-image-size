import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import ImageTool from "./ImageTool";
import { CtaLink, Faq, Sections } from "./PageBits";
import { imageWords, pageWords } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

export default function HomePage({ content, config, route }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="hero-band">
          <div className="hero-inner">
            <h1>{content.h1}</h1>
            <p>{content.heroText}</p>
          </div>
        </div>
        <section id="tool" className="tool-wrap" aria-label={imageWords.start}>
          <ImageTool t={imageWords} />
        </section>
        <div className="page-body">
          <div className="page-body-inner">
            <Sections sections={content.sections} />
            {content.ctas.length ? (
              <div className="cta-row closing-cta">
                {content.ctas.map((c) => (
                  <CtaLink key={c.label} cta={c} routePath={route.path} />
                ))}
              </div>
            ) : null}
            {content.faq?.length ? <Faq items={content.faq} title={pageWords.faqTitle} /> : null}
          </div>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
