import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { SectionProse, type Section } from "./ContentBlocks";
import { ToolClosing, splitLead } from "./PageParts";
import type { NativeRouteProps } from "./registry";

/** Who runs the site, why it exists, and what it does not do. */
export function AboutPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = (content.sections ?? []) as Section[];
  const [first, rest] = splitLead(content.heroText ?? "");
  const cta = content.ctas?.[0];

  return (
    <>
      <SiteHeader config={config} path={route.path} />
      <main id="main">
        <section className="page-hero">
          <div className="wrap page-hero-inner">
            <h1>{content.h1}</h1>
              {route.lastModified ? <p className="table-date">Last updated <time dateTime={route.lastModified}>{new Date(route.lastModified).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })}</time></p> : null}
            <p className="page-hero-lead">{first}</p>
            {rest ? <p className="page-hero-lead">{rest}</p> : null}
          </div>
        </section>
        <div className="wrap about-body">
          {sections.map((section) => (
            <SectionProse region key={section.id} section={section} />
          ))}
        </div>
        <ToolClosing cta={cta} anchor="/#tool" />
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
