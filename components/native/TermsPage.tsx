import LegalDoc from "@/components/native/LegalDoc";
import content from "@/content/terms.json";

export default function TermsPage() {
  return <LegalDoc slug="terms" content={content} />;
}
