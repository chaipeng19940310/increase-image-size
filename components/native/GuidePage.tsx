import type { SiteConfig } from "@/lib/site-config";
import { Container } from "@/components/Layout";
import { PageShell, PageHero, ContentSections, Faq, ToolClosing } from "./PageShell";
import type { PageContent } from "@/lib/content";

export default function GuidePage({ route, content, config }: { route: { path: string }; content: PageContent; config: SiteConfig }) {
  return (
    <PageShell config={config} current={route.path}>
      <PageHero doc={content} />
      <ContentSections
        sections={content.sections}
        asides={{
          "the-honest-rule": (
            <aside className="facts-card" aria-label="What enlarging does and does not do">
              <h3>Enlarging, in one line</h3>
              <dl className="facts-list">
                <div><dt>What it adds</dt><dd>pixels and bytes, estimated between the ones your file has</dd></div>
                <div><dt>What it never adds</dt><dd>new detail — no setting invents it</dd></div>
                <div><dt>What &ldquo;without losing quality&rdquo; means</dt><dd>the right method, format and settings, so the file passes what it must pass</dd></div>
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
              <div><dt>Product page</dt><dd><a href="/increase-resolution-of-image/">Make image bigger</a></dd></div>
              <div><dt>File size guide</dt><dd><a href="/increase-image-size-in-kb/">Increase image size in KB</a></dd></div>
              <div><dt>Pricing</dt><dd><a href="/pricing/">Pro plans</a></dd></div>
            </dl>
          </aside>
        }
      />
      <Container className="guide-links">
        <p>
          Ready to try it? <a href="/increase-resolution-of-image/">Open the pixel enlarger</a> or go straight to the{" "}
          <a href="/">size tool</a>.
        </p>
      </Container>
      <ToolClosing doc={content} href="/increase-resolution-of-image/" />
    </PageShell>
  );
}
