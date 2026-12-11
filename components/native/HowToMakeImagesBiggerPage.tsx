// The guide: a visitor who typed "make an image bigger" may mean kilobytes or
// pixels. The page settles which, shows the two routes side by side, and hands
// them to the tool at the end.
import content from "../../content/how-to-make-images-bigger.json";
import type { PageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { ClosingAction, Faq, SectionList, CopyInline } from "./PageParts";
import { ToolLine } from "./DocPage";

const page = content as unknown as PageContent;

export default function HowToMakeImagesBiggerPage() {
  const ui = uiStringsFor("en");
  const sections = page.sections ?? [];
  return (
    <>
      <SiteHeader config={siteConfig} current="/how-to-make-images-bigger/" />
      <main id="main">
        <section className="iis-doc-head">
          <div className="iis-wrap iis-guide-head">
            <h1 className="iis-h1">{page.h1}</h1>
            <p className="iis-lead"><CopyInline text={page.heroText} /></p>
            <ToolLine href="/#tool" label={ui.openTheTool} />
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
