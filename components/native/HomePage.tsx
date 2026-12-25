import { Section as LayoutSection } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { ImageSizeTool } from "./RouteClients";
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
        <div className="ss-stack">
          {data.example.split(/(?<=\.) (?=[A-Z])/).map(sentence => (
            <p className="lede" key={sentence}><RichText text={sentence} /></p>
          ))}
        </div>
      ) : null}
    >
      <ol className="step-list">
        {steps.map((step, index) => (
          <li key={step.title} className="step">
            <span className="step-num" aria-hidden="true">{index + 1}</span>
            <div>
              <h3>{step.title}</h3>
              {step.body.split(/(?<=\.) (?=[A-Z])/).map((sentence, i) => (
                <p className={i ? "detail-text" : undefined} key={sentence}><RichText text={sentence} /></p>
              ))}
            </div>
          </li>
        ))}
      </ol>
      {data.measurements?.length ? (
        <div>
          <h3 id="sample-measurements">Sample measurements</h3>
          <div className="ss-scroll">
            <table className="data-table" aria-label="Sample measurements">
              <tbody>
                {data.measurements.map(({ title, body }) => (
                  <tr key={title}>
                    <th scope="row">{title}</th>
                    <td><RichText text={body} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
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
