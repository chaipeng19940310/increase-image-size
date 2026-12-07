import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Sections, Faq, CtaLink } from "./PageBits";
import { pageWords } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

export default function AboutPage({ content, config, route }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="hero-band inner-hero">
          <div className="hero-inner">
            <h1>{content.h1}</h1>
            <p>{content.heroText}</p>
          </div>
        </div>
        <div className="page-body">
          <div className="page-body-inner">
            <Sections sections={content.sections} />
            {content.faq?.length ? <Faq items={content.faq} title={pageWords.faqTitle} /> : null}
            <section className="page-sec closing">
              <div className="cta-row closing-cta">
                {content.ctas.length
                  ? content.ctas.map((c) => (
                      <CtaLink key={c.label} cta={c} routePath={route.path} />
                    ))
                  : (
                    <a className="text-link" href="/">
                      {pageWords.backToTool}
                    </a>
                  )}
              </div>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
