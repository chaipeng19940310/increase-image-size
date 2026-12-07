import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Sections, Faq } from "./PageBits";
import ContactForm from "./ContactForm";
import { pageWords } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

export default function ContactPage({ content, config }: NativeRouteProps) {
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
          <div className="page-body-inner contact-grid">
            <div className="contact-card">
              <h2>{pageWords.contactFormTitle}</h2>
              <ContactForm />
            </div>
            <div className="contact-side">
              <Sections sections={content.sections} />
            </div>
          </div>
          {content.faq?.length ? (
            <div className="page-body-inner">
              <Faq items={content.faq} title={pageWords.faqTitle} />
            </div>
          ) : null}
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
