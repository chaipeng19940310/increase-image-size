import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { SectionProse, type Section } from "./ContentBlocks";
import { ContactForm } from "./ContactForm";
import { splitLead } from "./PageParts";
import type { NativeRouteProps } from "./registry";

/**
 * Contact: the form is the page. What to send sits beside it, and the rest of
 * the copy answers where the message goes.
 */
export function ContactPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = (content.sections ?? []) as Section[];
  const [first, rest] = splitLead(content.heroText ?? "");
  const beside = sections[0];
  const below = sections.slice(1);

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
          <div className="contact-side">
            {beside ? <SectionProse section={beside} /> : null}
          </div>
          <ContactForm />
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
