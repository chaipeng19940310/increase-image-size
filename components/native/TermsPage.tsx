import content from "../../content/terms.json";
import type { PageContent } from "@/lib/content";
import { DocPage } from "./DocPage";

const page = content as unknown as PageContent;
const schema = (page as unknown as { schema?: { dateModified?: string } }).schema;

export default function TermsPage() {
  return (
    <DocPage
      content={page}
      current="/terms/"
      closingHref="/#tool"
      closingLabel="Size an image to a target now"
      indexLabel="On this page"
      updated={schema?.dateModified}
    />
  );
}
