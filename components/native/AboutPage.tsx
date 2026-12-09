import { Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { rich } from "@/components/native/rich";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig } from "@/lib/site-config";
import content from "@/content/about.json";

const t = uiStringsFor(siteConfig.language);

export default function AboutPage() {
  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/about/" />
      <main id="main">
        <header className="page-hero">
          <div className="container">
            <h1>{content.h1}</h1>
            <p className="lede">{renderCopy(content.heroText)}</p>
          </div>
        </header>
        {content.sections.map((s) => {
          const items = (s as { items?: { title: string; body: string }[] }).items;
          return (
            <Section key={s.id} id={s.id} title={s.title} lead={rich(s.body ?? "", s.id)}>
              {items && (
                <ul className="point-list">
                  {items.map((item) => (
                    <li key={item.title}>
                      <h3>{item.title}</h3>
                      <p>{rich(item.body, s.id)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          );
        })}
        <Section id="try" title="Try the tool" lead="Everything on this page is one browser tab away.">
          <a className="btn btn-primary" href="/">
            Open the image size tool
          </a>
        </Section>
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
