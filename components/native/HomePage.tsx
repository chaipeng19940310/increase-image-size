import { Section, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ImageSizeTool from "@/components/native/ImageSizeTool";
import { rich } from "@/components/native/rich";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig } from "@/lib/site-config";
import content from "@/content/home.json";

const t = uiStringsFor(siteConfig.language);

export default function HomePage() {
  const firstSentence = content.heroText.split(/(?<=\.)\s/)[0];
  const chips = [
    t.chipExactKilobyte,
    t.chipWidthHeight,
    t.chipFormats,
    t.chipInBrowser,
  ];
  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/" />
      <main id="main">
        <div className="hero-band">
          <div className="ss-container hero-grid">
            <div className="hero-copy">
              <h1>{content.h1}</h1>
              <p className="hero-lede">{firstSentence}</p>
              <ul className="hero-chips">
                {chips.map((chip) => (
                  <li key={chip}>{chip}</li>
                ))}
              </ul>
            </div>
            <div className="hero-tool">
              <ImageSizeTool strings={t} sampleUrl="/images/portrait-input.jpg" />
            </div>
            <aside className="hero-proof" aria-label={t.proofLabel}>
              <p className="proof-title">PineFine · sample-ridge.jpg</p>
              <p className="proof-line">
                <span className="proof-num">176.3 KB</span> · 1880 × 1253 px
              </p>
              <p className="proof-pass">
                <span className="pass-mark" aria-hidden="true">
                  ✓
                </span>
                {t.proofPass}
              </p>
            </aside>
          </div>
        </div>

        {content.sections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={rich(section.body, section.id)}>
            {section.steps ? (
              <ol className="step-list">
                {section.steps.map((step) => (
                  <li key={step.title}>
                    <h3>{step.title}</h3>
                    <p>{renderCopy(step.body)}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <ul className="point-list">
                {section.items.map((item) => (
                  <li key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{rich(item.body, section.id)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        ))}

        <Section id="faq" title={t.faqTitle}>
          <div className="faq-list">
            {content.faq.map((entry) => (
              <details key={entry.question} className="faq-item">
                <summary>{entry.question}</summary>
                <p>{rich(entry.answer, entry.question)}</p>
              </details>
            ))}
          </div>
        </Section>

        <Closing
          title={t.closingTitle}
          line={t.closingLead}
          action={
            <div className="closing-action">
              <a className="btn btn-primary" href="/images/sample-ridge.jpg" download data-tool-download>
                {t.closingDownload}
              </a>
              <div className="mockup" aria-hidden="true">
                <p className="mockup-title">PineFine</p>
                <p className="mockup-line">sample-ridge.jpg · 1880 × 1253 · 176.3 KB</p>
                <p className="mockup-pass">Every requirement met</p>
              </div>
            </div>
          }
        />
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
