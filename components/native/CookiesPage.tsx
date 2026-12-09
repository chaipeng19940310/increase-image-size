import LegalDoc from "@/components/native/LegalDoc";
import content from "@/content/cookies.json";

export default function CookiesPage() {
  return <LegalDoc slug="cookies" content={content} />;
}
