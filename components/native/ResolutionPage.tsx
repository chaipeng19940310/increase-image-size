import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";
import { Container } from "@/components/Layout";
import { PixelEnlarger } from "./PixelEnlarger";
import {PageShell, PageHero, ContentSections, Faq, ToolClosing } from "./PageShell";
import type { PageContent } from "@/lib/content";

const PRO_OFFER = { id: "pro-monthly", tierId: "pro", href: "/api/pay/checkout?plan=pro" };

export default function ResolutionPage({ route, content, config }: { route: { path: string }; content: PageContent; config: SiteConfig }) {
  const strings = uiStringsFor(config.language);
  return (
    <PageShell config={config} current={route.path}>
      <PageHero doc={content} />
      <Container>
        <div id="tool" className="tool-anchor">
          <PixelEnlarger
            strings={strings.enlarger}
            offer={{ ...PRO_OFFER, button: strings.enlarger.offerButton, terms: strings.enlarger.offerTerms }}
          />
        </div>
      </Container>
      <ContentSections sections={content.sections} />
      <Faq faq={content.faq} />
      <ToolClosing doc={content} href="#tool" />
    </PageShell>
  );
}
