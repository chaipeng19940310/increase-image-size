import type { SiteConfig } from "@/lib/site-config";
import { Container } from "@/components/Layout";
import { PageShell, PageHero, ContentSections, Faq, ToolClosing } from "./PageShell";
import type { PageContent } from "@/lib/content";

export default function KbGuidePage({ route, content, config }: { route: { path: string }; content: PageContent; config: SiteConfig }) {
  return (
    <PageShell config={config} current={route.path}>
      <PageHero doc={content} />
      <ContentSections
        sections={content.sections}
        asides={{
          "step-by-step": (
            <aside className="facts-card" aria-label="The KB workflow in one line">
              <h3>The KB workflow</h3>
              <dl className="facts-list">
                <div><dt>Read</dt><dd>the form&rsquo;s minimum (and maximum) KB and its format</dd></div>
                <div><dt>Set</dt><dd>both limits in the tool, plus format and quality</dd></div>
                <div><dt>Check</dt><dd>the real exported file against every target, then download</dd></div>
              </dl>
            </aside>
          ),
        }}
      />
      <Faq
        faq={content.faq}
        aside={
          <aside className="facts-card" aria-label="Related pages">
            <h3>Related pages</h3>
            <dl className="facts-list">
              <div><dt>Free tool</dt><dd><a href="/">Resize or enlarge an image now</a></dd></div>
              <div><dt>Pixel guide</dt><dd><a href="/how-to-make-images-bigger/">How to make images bigger</a></dd></div>
              <div><dt>Resolution</dt><dd><a href="/increase-resolution-of-image/">Increase resolution of image</a></dd></div>
              <div><dt>Pricing</dt><dd><a href="/pricing/">Pro plans</a></dd></div>
            </dl>
          </aside>
        }
      />
      <Container className="guide-links">
        <p>
          Need more pixels too? <a href="/how-to-make-images-bigger/">See how to make images bigger</a> or open the{" "}
          <a href="/increase-resolution-of-image/">pixel enlarger</a>.
        </p>
      </Container>
      <ToolClosing doc={content} href="/increase-resolution-of-image/" />
    </PageShell>
  );
}
