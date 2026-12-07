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
            <p>{renderCopy(content.heroText)}</p>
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
