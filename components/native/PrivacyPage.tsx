import {PageShell, PageHero, ContentSections } from "./PageShell";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

export default function PrivacyPage({ route, content, config }: { route: { path: string }; content: PageContent; config: SiteConfig }) {
  return (
    <PageShell config={config} current={route.path}>
      <PageHero doc={content} />
      <div className="legal">
        <ContentSections sections={content.sections} />
      </div>
    </PageShell>
  );
}
