// The home page: the tool is the first screen. first screen is the tool itself.
import content from "../../content/home.json";
import type { PageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { ImageTargetTool } from "./ImageTargetTool";
import { ClosingAction, Faq, PageCtas, SectionList, CopyInline } from "./PageParts";

const page = content as unknown as PageContent;

export default function HomePage() {
  const ui = uiStringsFor("en");
  return (
    <>
      <SiteHeader config={siteConfig} current="/" />
      <main id="main">
        <section className="iis-hero" id="tool">
          <div className="iis-wrap iis-hero-in">
            <h1 className="iis-h1">{page.h1}</h1>
            <div className="iis-hero-tool">
              <ImageTargetTool ui={ui} idPrefix="home" />
            </div>
            <p className="iis-lead iis-hero-lead"><CopyInline text={page.heroText} /></p>
            <PageCtas content={page} />
          </div>
        </section>
        <SectionList content={page} />
        <Faq content={page} heading={ui.faqHeading} />
        <ClosingAction href="#tool" label={ui.backToTool} />
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
