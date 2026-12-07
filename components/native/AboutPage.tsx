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
            <p>{renderCopy(content.heroText)}</p>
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


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
