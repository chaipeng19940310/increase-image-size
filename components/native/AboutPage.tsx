import { PageShell, PageHero, ContentSections, Faq, type PageDoc, type PageConfig } from "./PageShell";

export default function AboutPage({ route, content, config }: { route: { path: string }; content: PageDoc; config: PageConfig }) {
  return (
    <PageShell config={config} current={route.path}>
      <PageHero doc={content} />
      <ContentSections sections={content.sections} />
      <Faq faq={content.faq} />
    </PageShell>
  );
}
