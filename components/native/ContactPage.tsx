// Contact: the form is the page. A visitor with a stuck file or a billing
// question should meet the message box where the eye lands, with the answer
// time and what to include beside it.
import content from "../../content/contact.json";
import type { PageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { ContactForm } from "./ContactForm";
import { ClosingAction, Faq, SectionList, CopyInline } from "./PageParts";

const page = content as unknown as PageContent;

export default function ContactPage() {
  const ui = uiStringsFor("en");
  return (
    <>
      <SiteHeader config={siteConfig} current="/contact/" />
      <main id="main">
        <section className="iis-doc-head" id="contact-form">
          <div className="iis-wrap iis-contact-grid">
            <div className="iis-contact-copy">
              <h1 className="iis-h1">{page.h1}</h1>
              <p className="iis-lead"><CopyInline text={page.heroText} /></p>
            </div>
            <ContactForm ui={ui} />
          </div>
        </section>
        <SectionList content={page} />
        <Faq content={page} heading={ui.faqHeading} />
        <ClosingAction href="/#tool" label={ui.sizeAnImage} />
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
