import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { rich } from "@/components/native/rich";

type LegalContent = {
  title: string;
  description: string;
  h1: string;
  heroText: string;
  sections: { id: string; title: string; body: string }[];
  schema?: unknown;
};

export default function LegalDoc({ slug, content }: { slug: string; content: LegalContent }) {
  return (
    <>
      <SiteHeader active={`/${slug}/`} />
      <main id="main">
        <header className="page-hero">
          <div className="container narrow">
            <h1>{content.h1}</h1>
            <p className="lede">{renderCopy(content.heroText)}</p>
          </div>
        </header>
        {content.sections.map((section) => (
          <section key={section.id} className="ss-section legal-section" id={section.id} aria-labelledby={`${section.id}-h`}>
            <div className="container narrow">
              <h2 id={`${section.id}-h`}>{section.title}</h2>
              <p>{rich(section.body, section.id)}</p>
            </div>
          </section>
        ))}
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
