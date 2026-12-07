import {PageShell, PageHero, ContentSections, Faq } from "./PageShell";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

export default function AboutPage({ route, content, config }: { route: { path: string }; content: PageContent; config: SiteConfig }) {
  return (
    <PageShell config={config} current={route.path}>
      <PageHero doc={content} />
      <ContentSections sections={content.sections} />
      <Faq faq={content.faq} />
    </PageShell>
  );
}
