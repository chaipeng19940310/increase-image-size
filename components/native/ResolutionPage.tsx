import { uiStringsFor } from "@/lib/ui-strings";
import { Container } from "@/components/Layout";
import { PixelEnlarger } from "./PixelEnlarger";
import { PageShell, PageHero, ContentSections, Faq, ToolClosing, type PageDoc, type PageConfig } from "./PageShell";

const PRO_OFFER = { id: "pro-monthly", tierId: "pro", href: "/api/pay/checkout?plan=pro-monthly" };

export default function ResolutionPage({ route, content, config }: { route: { path: string }; content: PageDoc; config: PageConfig }) {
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
      <ToolClosing doc={content} />
    </PageShell>
  );
}
