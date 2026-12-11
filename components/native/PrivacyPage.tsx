import content from "../../content/privacy.json";
import type { PageContent } from "@/lib/content";
import { DocPage } from "./DocPage";

const page = content as unknown as PageContent;
const schema = (page as unknown as { schema?: { dateModified?: string } }).schema;

export default function PrivacyPage() {
  return (
    <DocPage
      content={page}
      current="/privacy/"
      closingHref="/#tool"
      closingLabel="Size an image to a target now"
      indexLabel="On this page"
      updated={schema?.dateModified}
    />
  );
}
