import { Section as LayoutSection } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ImageSizeTool from "./ImageSizeTool";
import { RichText, Faq, FaqFigure, Sections, type FaqItem, type Section } from "./ContentBlocks";
import { ToolClosing } from "./PageParts";
import type { DirectAnswerBlock, QuickAnswerBlock } from "@/lib/content";
import type { NativeRouteProps } from "./registry";

function QuickAnswer({ data }: { data?: QuickAnswerBlock }) {
  if (!data) return null;
  const steps = data.steps ?? [];
  return (
    <LayoutSection
      id={data.id ?? "how-to-increase-image-size"}
      title={data.title}
      aside={data.example ? (
        <div className="ss-flow">
          <h3>Sample portrait: two JPEGs at the same scale</h3>
          <figure>
            <svg viewBox="0 0 1740 1300" role="img" aria-label="Full original portrait on the left and downloaded landscape crop on the right">
              <image href="/images/portrait-input.jpg" width="867" height="1300" />
              <image href="/images/sample-portrait-800x600.jpg" x="940" y="350" width="800" height="600" />
            </svg>
            <figcaption>Original (left) and download (right). The crop removes the top and bottom of the portrait.</figcaption>
          </figure>
          <div className="ss-scroll">
            <table>
              <caption>Sample measurements · 1 KB = 1,024 bytes</caption>
              <thead><tr><th>Measure</th><th>Minimum</th><th>Original</th><th>Download</th></tr></thead>
              <tbody>
                <tr><th scope="row">File size</th><td>50 KB<br />51,200 bytes</td><td>79.75 KB<br />81,660 bytes</td><td>62.25 KB<br />63,746 bytes</td></tr>
                <tr><th scope="row">Width</th><td>800 px</td><td>867 px</td><td>800 px</td></tr>
                <tr><th scope="row">Height</th><td>600 px</td><td>1,300 px</td><td>600 px</td></tr>
              </tbody>
            </table>
          </div>
          <p data-example-settings="portrait"><RichText text={data.example} /></p>
        </div>
      ) : null}
    >
      <ol className="step-list">
        {steps.map((step, index) => (
          <li key={step.title} className="step">
            <span className="step-num" aria-hidden="true">{index + 1}</span>
            <div>
              <h3>{step.title}</h3>
              <p><RichText text={step.body} /></p>
            </div>
          </li>
        ))}
      </ol>
    </LayoutSection>
  );
}

function DirectAnswer({ data }: { data?: DirectAnswerBlock }) {
  if (!data) return null;
  const rows = data.items ?? [];
  return (
    <section className="band band-alt" id={data.id ?? "direct-answer"} aria-labelledby="direct-answer-title">
      <div className="wrap ss-stack">
        <h2 id="direct-answer-title">{data.title}</h2>
        <p className="lede"><RichText text={data.body} /></p>
        {rows.length ? (
          <div className="ss-scroll">
            <table className="data-table" aria-label={data.title}>
              <tbody>
                {rows.map(({ title, body }) => (
                  <tr key={title}>
                    <th scope="row">{title}</th>
                    <td><RichText text={body} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {data.cta ? (
          <p className="closing-cta-row"><a className="ss-primary" href="#tool">{data.cta.label}</a></p>
        ) : null}
      </div>
    </section>
  );
}

export function HomePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = (content.sections ?? []) as Section[];
  const faq = (content.faq ?? []) as FaqItem[];
  const cta = content.ctas?.[0];

  return (
    <>
      <SiteHeader config={config} path={route.path} />
      <main id="main">
        <section className="ss-hero" id="tool" aria-labelledby="tool-title">
          <div className="ss-hero-inner">
            <div className="ss-hero-head">
              <h1 id="tool-title">{content.h1}</h1>
            </div>
            <div className="tool-panel">
              <ImageSizeTool strings={t} />
            </div>
            <p className="hero-tail ss-hero-lead"><RichText text={content.heroText ?? ""} /></p>
          </div>
        </section>
        <QuickAnswer data={content.quickAnswer} />
        <DirectAnswer data={content.directAnswer} />
        <Sections leadWithHeading sections={sections} headingIds={{ "how-it-works": "when-forms-reject", limitations: "limits-and-privacy" }} />
        <Faq items={faq} heading={t.faqHeading} headingId="questions-people-ask" figure={<FaqFigure />} />
        <ToolClosing cta={cta} />
        <p className="table-date">Last updated <time dateTime="2026-12-13">December 13, 2026</time></p>
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
