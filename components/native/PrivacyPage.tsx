import { PageShell, PageHero, ContentSections, type PageDoc, type PageConfig } from "./PageShell";

export default function PrivacyPage({ route, content, config }: { route: { path: string }; content: PageDoc; config: PageConfig }) {
  return (
    <PageShell config={config} current={route.path}>
      <PageHero doc={content} />
      <div className="legal">
        <ContentSections sections={content.sections} />
      </div>
    </PageShell>
  );
}
