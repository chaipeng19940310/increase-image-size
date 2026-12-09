import LegalDoc from "@/components/native/LegalDoc";
import content from "@/content/privacy.json";

export default function PrivacyPage() {
  return <LegalDoc slug="privacy" content={content} />;
}
