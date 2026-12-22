import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { SectionProse, type Section } from "./ContentBlocks";
import { ContactForm } from "./ContactForm";
import { splitLead } from "./PageParts";
import type { NativeRouteProps } from "./registry";

/**
 * Contact: the form is the page, so it leads at the top of the left column.
 * The remaining section is stacked directly under it inside the same column,
 * so the column carries its own content however tall the beside section runs
 * and no empty gap can open under the form.
 */
export function ContactPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = (content.sections ?? []) as Section[];
  const [first, rest] = splitLead(content.heroText ?? "");
  const [beside, extra, ...below] = sections;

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
        <div className="wrap contact-grid">
          <div className="contact-col">
            <ContactForm />
            {extra ? <SectionProse section={extra} /> : null}
          </div>
          <div className="contact-side">
            {beside ? <SectionProse section={beside} /> : null}
          </div>
        </div>
        {below.length ? (
          <div className="wrap contact-body">
            {below.map((section) => (
              <SectionProse key={section.id} section={section} />
            ))}
          </div>
        ) : null}
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
