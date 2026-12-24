import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ImageSizeTool from "./ImageSizeTool";
import { RichText, Faq, FaqFigure, SectionProse, type FaqItem, type Section } from "./ContentBlocks";
import { ToolClosing } from "./PageParts";
import { SampleRunButton } from "./SampleRunButton";
import type { NativeRouteProps } from "./registry";
import type { ReactNode } from "react";

type UiStrings = ReturnType<typeof uiStringsFor>;

/* The page's one worked sample: the portrait the tool itself loads, and the
   receipt its real engine produced for it at a 50 KB target (measured before
   this page shipped). "Run this sample" replays it on the live engine. */
const SAMPLE = {
  file: "portrait-input.jpg",
  dims: "867 × 1300",
  inBytes: "81,660",
  inKb: "80 KB",
  outBytes: "100,150",
  outKb: "98 KB",
  targetKb: 50,
};

/** The desk scene: what a byte-counting upload form looks like from the visitor's side. */
const FORM_FIGURE = {
  src: "/images/form-and-phone.png",
  alt: "A person filling in a paper application form at a desk",
  caption: "A form that rejects a photo counts bytes on disk, not how the picture looks.",
};

function Lede({ section }: { section: Section }) {
  return section.body ? <p className="lede"><RichText text={section.body} /></p> : null;
}

/** 1 — steps: plainly numbered, one line each. */
function StepsRow({ section }: { section: Section }) {
  return (
    <section className="home-row" id={section.id}>
      <div className="home-row-head">
        <h2>{section.title}</h2>
        <Lede section={section} />
      </div>
      <ol className="steps-plain">
        {(section.steps ?? []).map((step, index) => (
          <li key={step.title}>
            <span className="steps-plain-num" aria-hidden="true">{index + 1}</span>
            <p><strong>{step.title}.</strong> {step.body ? <RichText text={step.body} /> : null}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** 2 — prose beside the desk-scene figure (7 / 5). */
function FigureRow({ section }: { section: Section }) {
  return (
    <section className="home-row home-row-75" id={section.id}>
      <div className="home-prose">
        <h2>{section.title}</h2>
        <Lede section={section} />
        <ul className="point-list-plain">
          {(section.items ?? []).map((item) => (
            <li key={item.title}>
              <strong>{item.title}.</strong> {item.body ? <RichText text={item.body} /> : null}
            </li>
          ))}
        </ul>
      </div>
      <figure className="home-figure">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={FORM_FIGURE.src} alt={FORM_FIGURE.alt} loading="lazy" />
        <figcaption>{FORM_FIGURE.caption}</figcaption>
      </figure>
    </section>
  );
}

/** 3 — prose beside the worked receipt (6 / 6), the sample marked as a sample. */
function ReceiptRow({ section, t }: { section: Section; t: UiStrings }) {
  return (
    <section className="home-row home-row-66" id={section.id}>
      <div className="home-prose">
        <h2>{section.title}</h2>
        <Lede section={section} />
        <ul className="point-list-plain">
          {(section.items ?? []).map((item) => (
            <li key={item.title}>
              <strong>{item.title}.</strong> {item.body ? <RichText text={item.body} /> : null}
            </li>
          ))}
        </ul>
      </div>
      <div className="receipt-sample" data-shipsite-sample>
        <figure className="receipt-sample-figure">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/portrait-input.jpg" alt="The sample portrait photograph the tool loads" loading="lazy" />
          <figcaption>
            In: {SAMPLE.file}, {SAMPLE.dims} pixels, {SAMPLE.inBytes} bytes ({SAMPLE.inKb}).
          </figcaption>
        </figure>
        <div className="iis-receipt receipt-slip">
          <div className="iis-receipt-head">
            <span>{SAMPLE.file}</span>
            <span>{SAMPLE.outKb} JPEG</span>
          </div>
          <p className="iis-figure-big">{SAMPLE.outBytes} {t.bytesWord}</p>
          <p className="iis-figure-sub">{t.atLeast} {SAMPLE.targetKb} KB — 50,000 / 51,200 {t.bytesWord}</p>
          <ul className="iis-rows">
            <li className="iis-row">
              <span className="iis-row-label">{t.weight}</span>
              <span className="iis-row-value">{SAMPLE.inBytes} → {SAMPLE.outBytes} {t.bytesWord}</span>
              <span className="iis-verdict">{t.pass}</span>
            </li>
            <li className="iis-row">
              <span className="iis-row-label">{t.pixels}</span>
              <span className="iis-row-value">{SAMPLE.dims}, unchanged</span>
              <span className="iis-verdict">{t.pass}</span>
            </li>
            <li className="iis-row">
              <span className="iis-row-label">{t.floorDecimal}</span>
              <span className="iis-row-value">50,000 {t.bytesWord}</span>
              <span className="iis-verdict">{t.pass}</span>
            </li>
            <li className="iis-row">
              <span className="iis-row-label">{t.floorBinary}</span>
              <span className="iis-row-value">51,200 {t.bytesWord}</span>
              <span className="iis-verdict">{t.pass}</span>
            </li>
          </ul>
          <SampleRunButton label={t.runSample} />
          <p className="receipt-sample-note">{t.runSampleNote}</p>
        </div>
      </div>
    </section>
  );
}

/** 4 — the two closing prose blocks side by side (7 / 5). */
function ProsePairRow({ sections }: { sections: Section[] }) {
  if (!sections.length) return null;
  return (
    <div className="home-row home-row-75">
      {sections.map((section) => (
        <section key={section.id} id={section.id} className="home-prose">
          <h2>{section.title}</h2>
          <Lede section={section} />
          {(section.items ?? []).length ? (
            <ul className="point-list-plain">
              {section.items?.map((item) => (
                <li key={item.title}>
                  <strong>{item.title}.</strong> {item.body ? <RichText text={item.body} /> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </div>
  );
}

/** The stack: every section rendered in content order, each in its drawn variant. */
function HomeStack({ sections, t }: { sections: Section[]; t: UiStrings }) {
  const out: ReactNode[] = [];
  const pair: Section[] = [];
  const flushPair = () => {
    if (pair.length) {
      out.push(<ProsePairRow sections={pair} key={pair.map((s) => s.id).join("-")} />);
      pair.length = 0;
    }
  };
  for (const section of sections) {
    if (section.id === "quality-and-resolution" || section.id === "free-and-pro") {
      pair.push(section);
      continue;
    }
    flushPair();
    if (section.id === "how-it-works") {
      out.push(<StepsRow section={section} key={section.id} />);
    } else if (section.id === "why-forms-reject") {
      out.push(<FigureRow section={section} key={section.id} />);
    } else if (section.id === "what-the-receipt-shows") {
      out.push(<ReceiptRow section={section} t={t} key={section.id} />);
    } else {
      out.push(<SectionProse section={section} key={section.id} />);
    }
  }
  flushPair();
  return <div className="ss-stack">{out}</div>;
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
        <HomeStack sections={sections} t={t} />
        <Faq items={faq} heading={t.faqHeading} headingId="questions-people-ask" figure={<FaqFigure />} />
        <ToolClosing cta={cta} />
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
