// The resolution guide: the visitor typed "increase resolution" and may mean
// pixels or kilobytes. The page settles which one they need, then hands them
// to the tool that does the job they actually have.
import content from "../../content/increase-resolution-of-image.json";
import type { PageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { ClosingAction, Faq, SectionList, CopyInline } from "./PageParts";
import { ToolLine } from "./DocPage";

const page = content as unknown as PageContent;

export default function IncreaseResolutionOfImagePage() {
  const ui = uiStringsFor("en");
  const sections = page.sections ?? [];
  return (
    <>
      <SiteHeader config={siteConfig} current="/increase-resolution-of-image/" />
      <main id="main">
        <section className="iis-doc-head">
          <div className="iis-wrap iis-guide-head">
            <h1 className="iis-h1">{page.h1}</h1>
            <p className="iis-lead"><CopyInline text={page.heroText} /></p>
            <ToolLine href="/" label={ui.openTheTool} />
          </div>
        </section>
        <div className="iis-doc">
          <div className="iis-wrap iis-doc-grid">
            <nav className="iis-doc-index" aria-label={ui.onThisPage}>
              <ol>
                {sections.map((section) => (
                  <li key={section.id}>
                    <a href={"#sec-" + section.id}>{section.title ?? section.id}</a>
                  </li>
                ))}
                {page.faq?.length ? <li><a href="#sec-faq">Questions</a></li> : null}
              </ol>
            </nav>
            <div className="iis-doc-body">
              <SectionList content={page} />
              <Faq content={page} heading={ui.faqHeading} />
            </div>
          </div>
        </div>
        <ClosingAction href="/#tool" label={ui.sizeAnImage} />
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
