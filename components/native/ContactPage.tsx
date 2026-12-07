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
            <p>{content.heroText}</p>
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
