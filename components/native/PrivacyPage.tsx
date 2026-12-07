import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Sections, Faq } from "./PageBits";
import { pageWords } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

export default function PrivacyPage({ content, config }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="page-body legal">
          <div className="page-body-inner">
            <h1>{content.h1}</h1>
            <p className="legal-updated">{pageWords.updated}</p>
            <Sections sections={content.sections} />
            {content.faq?.length ? <Faq items={content.faq} title={pageWords.faqTitle} /> : null}
          </div>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
