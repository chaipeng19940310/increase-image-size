import { uiStringsFor } from "@/lib/ui-strings";
import { Container, Section } from "@/components/Layout";
import { PageShell, PageHero, ContentSections, renderCopy, type PageDoc, type PageConfig } from "./PageShell";
import { ContactForm } from "./ContactForm";

export default function ContactPage({ route, content, config }: { route: { path: string }; content: PageDoc; config: PageConfig }) {
  const strings = uiStringsFor(config.language);
  return (
    <PageShell config={config} current={route.path}>
      <PageHero doc={content} />
      <ContentSections sections={content.sections} skipIds={["form-note"]} />
      <Container>
        <Section id="form" title="Write to us">
          <ContactForm strings={strings.contact} />
          {content.sections
            .filter((section) => section.id === "form-note")
            .map((section) => (
              <p key={section.id}>{renderCopy(section.body ?? "")}</p>
            ))}
        </Section>
      </Container>
    </PageShell>
  );
}
