import { uiStringsFor } from "@/lib/ui-strings";
import { Container } from "@/components/Layout";
import { ImageSizeTool } from "./ImageSizeTool";
import { PageShell, PageHero, ContentSections, Faq, type PageDoc, type PageConfig } from "./PageShell";

const PRO_OFFER = { id: "pro-monthly", tierId: "pro", href: "/api/pay/checkout?plan=pro-monthly" };

export default function HomePage({ route, content, config }: { route: { path: string }; content: PageDoc; config: PageConfig }) {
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
      <Faq faq={content.faq} />
    </PageShell>
  );
}
