import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";
import { Container, Section } from "@/components/Layout";
import { ImageSizeTool } from "./ImageSizeTool";
import { PixelEnlarger } from "./PixelEnlarger";
import {PageShell, PageHero, ContentSections, Faq, ToolClosing } from "./PageShell";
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
      <ContentSections
        sections={content.sections}
        asides={{
          "how-it-works": (
            <aside className="facts-card" aria-label="What the tool verifies">
              <h3>A worked job</h3>
              <p>One portrait, one form. The targets the form asked for, and what the tool reports on the finished file:</p>
              <dl className="facts-list">
                <div><dt>File size</dt><dd>at least 20 KB — the report shows the real KB</dd></div>
                <div><dt>Pixel dimensions</dt><dd>exactly 600 × 600 — the report shows the real width and height</dd></div>
                <div><dt>Output format</dt><dd>JPEG only — the report reads the format from the file</dd></div>
                <div><dt>Aspect ratio</dt><dd>1:1 square — kept unless the form demands otherwise</dd></div>
              </dl>
              <p>Every line is checked on the file itself, not on the settings you typed.</p>
            </aside>
          ),
          limitations: (
            <aside className="facts-card" aria-label="Free and Pro at a glance">
              <h3>Free and Pro at a glance</h3>
              <dl className="facts-list">
                <div><dt>Free</dt><dd>1 image per job, no account</dd></div>
                <div><dt>Pro</dt><dd>20 saved presets and 200 verification reports a month</dd></div>
                <div><dt>Where it runs</dt><dd>In your browser, on both plans</dd></div>
              </dl>
              <p><a href="/pricing/">Pricing and plans</a></p>
            </aside>
          ),
        }}
      />
      <Section id="enlarger" title="Need a bigger picture, not a smaller file?" band>
        <p>
          The pixel enlarger below scales a photo up in your browser — pick a
          size multiple and it redraws the image at the new dimensions. For
          the full walkthrough, see{" "}
          <a href="/increase-resolution-of-image/">increase resolution of image</a>.
        </p>
        <PixelEnlarger strings={strings.enlarger} offer={{ ...PRO_OFFER, button: strings.enlarger.offerButton, terms: strings.enlarger.offerTerms }} />
      </Section>
      <Faq
        faq={content.faq}
        aside={
          <aside className="facts-card" aria-label="Quick facts">
            <h3>Quick facts</h3>
            <dl className="facts-list">
              <div><dt>Input</dt><dd>JPEG, PNG or WebP from your device</dd></div>
              <div><dt>Privacy</dt><dd>Read and resized in your browser, never uploaded</dd></div>
              <div><dt>Cost</dt><dd>Free for a single image, no account</dd></div>
              <div><dt>Formats kept</dt><dd>JPEG or PNG — the report reads the format from the file</dd></div>
            </dl>
          </aside>
        }
      />
      <ToolClosing doc={content} href="#tool" />
    </PageShell>
  );
}
