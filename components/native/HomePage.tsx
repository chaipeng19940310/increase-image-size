import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";
import { Container } from "@/components/Layout";
import { ImageSizeTool } from "./ImageSizeTool";
import { PixelEnlarger } from "./PixelEnlarger";
import {PageShell, PageHero, ContentSections, Faq } from "./PageShell";
import type { PageContent } from "@/lib/content";

const PRO_OFFER = { id: "pro-monthly", tierId: "pro", href: "/api/pay/checkout?plan=pro" };

export default function HomePage({ route, content, config }: { route: { path: string }; content: PageContent; config: SiteConfig }) {
  const strings = uiStringsFor(config.language);
  return (
    <PageShell config={config} current={route.path}>
      <PageHero doc={content} />
      <Container>
        <div id="tool" className="tool-anchor">
          <ImageSizeTool
            strings={strings.sizeTool}
            offer={{ ...PRO_OFFER, button: strings.sizeTool.offerButton, terms: strings.sizeTool.offerTerms }}
          />
        </div>
      </Container>
      <ContentSections sections={content.sections} />
      <section className="section" id="enlarger" aria-labelledby="enlarger-title">
        <div className="container tool-wrap">
          <h2 id="enlarger-title">Need a bigger picture, not a smaller file?</h2>
          <p>
            The pixel enlarger below scales a photo up in your browser — pick a
            size multiple and it redraws the image at the new dimensions.
          </p>
          <PixelEnlarger strings={strings.enlarger} offer={{ ...PRO_OFFER, button: strings.enlarger.offerButton, terms: strings.enlarger.offerTerms }} />
        </div>
      </section>
      <Faq faq={content.faq} />
    </PageShell>
  );
}
