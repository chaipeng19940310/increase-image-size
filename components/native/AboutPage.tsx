import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { SectionProse, type Section } from "./ContentBlocks";
import { splitLead } from "./PageParts";
import type { NativeRouteProps } from "./registry";

/**
 * Who runs the site, why it exists, and what it does not do. The page ends on
 * what it is for — the contact link sits inside the copy's own sentence, and
 * the footer, not a closing band, gives the way back to the tool.
 */
export function AboutPage({ route, content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as Section[];
  const [first, rest] = splitLead(content.heroText ?? "");

  return (
    <>
      <SiteHeader config={config} path={route.path} />
      <main id="main">
        <section className="page-hero">
          <div className="wrap page-hero-inner">
            <h1>{content.h1}</h1>
            {first ? <p className="page-hero-lead">{first}</p> : null}
            {rest ? <p className="page-hero-lead">{rest}</p> : null}
          </div>
        </section>
        <div className="wrap about-body">
          {sections.map((section) => (
            <SectionProse key={section.id} section={section} />
          ))}
        </div>
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
