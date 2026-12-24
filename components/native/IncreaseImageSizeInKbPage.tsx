import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import {
  RichText,
  Faq,
  FaqFigure,
  SectionProse,
  SectionTableBlock,
  type FaqItem,
  type Section,
} from "./ContentBlocks";
import ImageSizeTool from "./ImageSizeTool";
import { ToolClosing } from "./PageParts";
import type { NativeRouteProps } from "./registry";

/**
 * The KB entrance: a visitor whose upload form names an exact KB floor.
 * Same arc as home — the working tool first on the moss field, preset to a
 * KB floor — then the questions in the order they ask them.
 */

const PORTRAIT_EXAMPLE = {
  src: "/images/portrait-worked-example.jpg",
  alt: "Portrait photograph of the kind application forms ask for",
  caption:
    "A portrait photo of the kind application portals demand — what the form reads is its byte count, not its looks.",
};

function Lede({ body }: { body?: string }) {
  return body ? (
    <p className="lede">
      <RichText text={body} />
    </p>
  ) : null;
}

/** Steps as a plainly numbered list, same treatment as the home page. */
function StepsRow({ section }: { section: Section }) {
  return (
    <section className="home-row" id={section.id}>
      <div className="home-row-head">
        <h2>{section.title}</h2>
        <Lede body={section.body} />
      </div>
      <ol className="steps-plain">
        {(section.steps ?? []).map((step, index) => (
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
    </section>
  );
}

/** The target table set beside the portrait example (7 / 5 on desktop). */
function TargetsRow({ section }: { section: Section }) {
  return (
    <section className="home-row home-row-75" id={section.id}>
      <div className="home-prose">
        <h2>{section.title}</h2>
        <Lede body={section.body} />
        <ul className="point-list-plain">
          {(section.items ?? []).map((item) => (
            <li key={item.title}>
              <strong>{item.title}.</strong> {item.body ? <RichText text={item.body} /> : null}
            </li>
          ))}
        </ul>
        {section.table ? <SectionTableBlock table={section.table} /> : null}
      </div>
      <figure className="home-figure">
        <img src={PORTRAIT_EXAMPLE.src} alt={PORTRAIT_EXAMPLE.alt} loading="lazy" />
        <figcaption>{PORTRAIT_EXAMPLE.caption}</figcaption>
      </figure>
    </section>
  );
}

export function IncreaseImageSizeInKbPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = (content.sections ?? []) as Section[];
  const faq = (content.faq ?? []) as FaqItem[];
  const cta = content.ctas?.[0];
  const faqSection = sections.find((section) => section.id === "faq");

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
              <ImageSizeTool strings={t} initialKb="50" />
            </div>
            <p className="hero-tail ss-hero-lead">
              <RichText text={content.heroText ?? ""} />
            </p>
          </div>
        </section>
        <div className="wrap ss-stack">
          {sections.map((section) => {
            if (section.id === "kb-steps") return <StepsRow key={section.id} section={section} />;
            if (section.id === "kb-targets") return <TargetsRow key={section.id} section={section} />;
            if (section.id === "faq") return null; // the Faq list below answers it
            return <SectionProse key={section.id} section={section} />;
          })}
        </div>
        <Faq
          items={faq}
          heading={faqSection?.title ?? t.faqHeading}
          intro={faqSection?.body}
          headingId="kb-questions"
          figure={<FaqFigure />}
        />
        <ToolClosing cta={cta} />
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
