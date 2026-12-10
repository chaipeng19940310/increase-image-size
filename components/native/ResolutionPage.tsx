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
      <ContentSections
        sections={content.sections}
        asides={{
          "how-to-enlarge": (
            <aside className="facts-card" aria-label="A worked enlargement">
              <h3>A worked enlargement</h3>
              <p>A 1000 × 1000 photo, doubled:</p>
              <dl className="facts-list">
                <div><dt>Before</dt><dd>1000 × 1000 pixels</dd></div>
                <div><dt>Scale</dt><dd>2×</dd></div>
                <div><dt>After</dt><dd>2000 × 2000 pixels — twice the width, four times the pixels</dd></div>
                <div><dt>File</dt><dd>saved as JPEG or WebP, your pick in the tool</dd></div>
              </dl>
            </aside>
          ),
          "when-resolution-matters": (
            <aside className="facts-card" aria-label="Print sizes at 300 ppi">
              <h3>Print sizes at 300 ppi</h3>
              <dl className="facts-list">
                <div><dt>6 × 4 inch print</dt><dd>about 1800 × 1200 pixels</dd></div>
                <div><dt>5 × 5 inch square</dt><dd>about 1500 × 1500 pixels</dd></div>
                <div><dt>Rule</dt><dd>printed inches × 300 = the pixels to ask the tool for</dd></div>
              </dl>
            </aside>
          ),
          "resampling-limits": (
            <aside className="facts-card" aria-label="What holds up and what softens">
              <h3>What holds up, what softens</h3>
              <dl className="facts-list">
                <div><dt>2× enlargement</dt><dd>usually close to the original at normal viewing distance</dd></div>
                <div><dt>Thumbnail to poster</dt><dd>fine edges go blurry; no setting recreates missing detail</dd></div>
                <div><dt>Best source</dt><dd>the original camera file, not a screenshot or a re-saved copy</dd></div>
              </dl>
            </aside>
          ),
        }}
      />
      <Faq
        faq={content.faq}
        aside={
          <aside className="facts-card" aria-label="Quick facts">
            <h3>Quick facts</h3>
            <dl className="facts-list">
              <div><dt>Input</dt><dd>JPEG, PNG or WebP from your device</dd></div>
              <div><dt>Where it runs</dt><dd>In your browser, nothing uploaded</dd></div>
              <div><dt>Cost</dt><dd>Free for a single image, no account</dd></div>
              <div><dt>Output</dt><dd>JPEG or WebP, chosen in the tool</dd></div>
              <div><dt>File size guide</dt><dd><a href="/increase-image-size-in-kb/">Increase image size in KB</a></dd></div>
            </dl>
          </aside>
        }
      />
      <ToolClosing doc={content} href="#tool" />
    </PageShell>
  );
}
