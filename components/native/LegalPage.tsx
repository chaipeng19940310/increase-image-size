import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { RichText, SectionProse, Toc, type Section } from "./ContentBlocks";
import type { NativeRouteProps } from "./registry";

/**
 * The four legal pages share one reading frame: a short hero, the policy's own
 * index on the left and the clauses in order. Each page renders its own copy.
 */
export function LegalPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = (content.sections ?? []) as Section[];
  const lead = (content.heroText ?? "").trim();

  return (
    <>
      <SiteHeader config={config} path={route.path} />
      <main id="main">
        <section className="legal-hero">
          <div className="legal-hero-inner">
            <h1>{content.h1}</h1>
            {lead ? (
              <p>
                <RichText text={lead} />
              </p>
            ) : null}
            {route.lastModified ? <p className="table-date">Last updated <time dateTime={route.lastModified}>{new Date(route.lastModified).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })}</time></p> : null}
          </div>
        </section>
        <div className="wrap legal-layout legal-main">
          <Toc sections={sections} heading={t.onThisPage} />
          <div className="legal-body">
            {sections.map((section) => (
              <SectionProse key={section.id} section={section} />
            ))}
          </div>
        </div>
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
