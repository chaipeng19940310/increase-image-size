import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import {
  RichText,
  Faq,
  FaqFigure,
  SectionProse,
  type FaqItem,
  type Section,
} from "./ContentBlocks";
import ImageSizeTool from "./ImageSizeTool";
import { ToolClosing } from "./PageParts";
import type { NativeRouteProps } from "./registry";

/**
 * The pixel entrance: a visitor whose form demands minimum pixel dimensions.
 * Same arc as home and the KB page — the working tool first, opened on a
 * pixel-width floor — then the questions in the order they ask them. The
 * worked example follows a real 400 × 252 photo; the tool's sample loads
 * that exact file, so a visitor can reproduce the example on the engine.
 */

const EXAMPLE_FIGURE = {
  src: "/images/example/ridge-400.jpg",
  alt: "A landscape photograph of a mountain ridge, saved at 400 × 252 pixels",
  caption:
    "The photo the worked example follows, on disk at 400 × 252 pixels — below a 600 × 600 floor until the tool raises it.",
};

function Lede({ body }: { body?: string }) {
  return body ? (
    <p className="lede">
      <RichText text={body} />
    </p>
  ) : null;
}

/** The worked example: its steps beside the example photo itself (7 / 5). */
function ExampleRow({ section }: { section: Section }) {
  return (
    <section className="home-row home-row-75" id={section.id}>
      <div className="home-prose">
        <h2>{section.title}</h2>
        <Lede body={section.body} />
        {section.steps?.length ? (
          <ol className="steps-plain">
            {section.steps.map((step, index) => (
              <li key={step.title}>
                <span className="steps-plain-num" aria-hidden="true">
                  {index + 1}
                </span>
                <p>
                  <strong>{step.title}.</strong> {step.body ? <RichText text={step.body} /> : null}
                </p>
              </li>
            ))}
          </ol>
        ) : null}
      </div>
      <figure className="home-figure">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={EXAMPLE_FIGURE.src} alt={EXAMPLE_FIGURE.alt} loading="lazy" />
        <figcaption>{EXAMPLE_FIGURE.caption}</figcaption>
      </figure>
    </section>
  );
}

export function IncreaseResolutionOfImagePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = (content.sections ?? []) as Section[];
  const faq = (content.faq ?? []) as FaqItem[];
  const cta = content.ctas?.[0];
  const closing = sections.find((section) => section.id === "closing");

  return (
    <>
      <SiteHeader config={config} path={route.path} />
      <main id="main">
        <section className="ss-hero" id="tool">
          <div className="ss-hero-inner">
            <div className="ss-hero-head">
              <h1>{content.h1}</h1>
            </div>
            <div className="tool-panel">
              <ImageSizeTool
                strings={t}
                initialKb=""
                initialWidth="600"
                sampleSrc="/images/example/ridge-400.jpg"
                sampleLabel={t.samplePhoto}
                sampleHint={t.samplePhotoHint}
              />
            </div>
            <p className="hero-tail ss-hero-lead">
              <RichText text={content.heroText ?? ""} />
            </p>
          </div>
        </section>
        <div className="wrap ss-stack">
          {sections.map((section) => {
            if (section.id === "worked-example")
              return <ExampleRow key={section.id} section={section} />;
            if (section.id === "closing") return null;
            if (section.id === "faq")
              return (
                <Faq
                  key="faq"
                  items={faq}
                  heading={section.title ?? t.faqHeading}
                  intro={section.body}
                  headingId="pixel-questions"
                  figure={<FaqFigure />}
                />
              );
            return <SectionProse key={section.id} section={section} />;
          })}
        </div>
        <ToolClosing
          cta={cta}
          title={closing?.title}
          body={closing?.body ? <RichText text={closing.body} /> : undefined}
        />
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
