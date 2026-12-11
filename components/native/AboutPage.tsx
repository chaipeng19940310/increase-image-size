// About: who runs the tool and where the work happens. The visitor's question
// is whether this thing is safe and who is behind it, so the answer is the
// first thing on the page, and the sections follow in the copy's order.
import content from "../../content/about.json";
import type { PageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { ClosingAction, Faq, PageCtas, SectionList, CopyInline } from "./PageParts";

const page = content as unknown as PageContent;

export default function AboutPage() {
  const ui = uiStringsFor("en");
  return (
    <>
      <SiteHeader config={siteConfig} current="/about/" />
      <main id="main">
        <section className="iis-doc-head">
          <div className="iis-wrap iis-about-head">
            <h1 className="iis-h1">{page.h1}</h1>
            <p className="iis-lead"><CopyInline text={page.heroText} /></p>
            <PageCtas content={page} />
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
