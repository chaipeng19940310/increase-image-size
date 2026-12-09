import { Section, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { rich } from "@/components/native/rich";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig } from "@/lib/site-config";

type GuideContent = {
  h1: string;
  heroText: string;
  ctas?: { label: string; href: string; primary?: boolean }[];
  sections: {
    id: string;
    title: string;
    body?: string;
    items?: { title: string; body: string }[];
    steps?: { title: string; body: string }[];
  }[];
  faq?: { question: string; answer: string }[];
  schema?: unknown;
};

const t = uiStringsFor(siteConfig.language);

export default function GuideBody({ slug, content }: { slug: string; content: GuideContent }) {
  const toolCta = content.ctas?.find((c) => c.primary) ?? content.ctas?.[0];
  return (
    <>
      <SiteHeader active={`/${slug}/`} />
      <main id="main">
        <header className="page-hero">
          <div className="container narrow">
            <h1>{content.h1}</h1>
            <p className="lede">{renderCopy(content.heroText)}</p>
            {toolCta ? (
              <p className="hero-cta">
                <a className="btn btn-primary" href={toolCta.href}>
                  {toolCta.label}
                </a>
              </p>
            ) : null}
          </div>
        </header>

        {content.sections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={rich(section.body ?? "", section.id)}>
            {section.steps ? (
              <ol className="step-list">
                {section.steps.map((step) => (
                  <li key={step.title}>
                    <h3>{step.title}</h3>
                    <p>{rich(step.body, step.title)}</p>
                  </li>
                ))}
              </ol>
            ) : section.items ? (
              <ul className="point-list">
                {section.items.map((item) => (
                  <li key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{rich(item.body, section.id)}</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </Section>
        ))}

        {content.faq ? (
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
        ) : null}

        {toolCta ? (
          <Closing
            title={toolCta.label}
            line={content.heroText}
            action={
              <a className="btn btn-primary" href={toolCta.href}>
                {toolCta.label}
              </a>
            }
          />
        ) : null}

        {content.schema ? (
          <script type="application/ld+json">{JSON.stringify(content.schema)}</script>
        ) : null}
      </main>
      <SiteFooter />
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
