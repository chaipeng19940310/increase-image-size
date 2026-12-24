import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { SectionProse, type Section } from "./ContentBlocks";
import { ContactForm } from "./ContactForm";
import { splitLead } from "./PageParts";
import type { NativeRouteProps } from "./registry";

/**
 * Contact: the form is the page, so it leads — a centred panel directly under
 * the hero — and the guidance sections follow it in content order.
 */
export function ContactPage({ route, content, config }: NativeRouteProps) {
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
            {cta ? (
              <p className="page-hero-cta">
                <Link href={cta.href}>{cta.label}</Link>
              </p>
            ) : null}
          </div>
        </section>
        <div className="wrap contact-body">
          <section className="contact-panel" aria-label="Message form">
            <ContactForm />
          </section>
          {sections.map((section) => (
            <SectionProse key={section.id} section={section} />
          ))}
        </div>
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}
