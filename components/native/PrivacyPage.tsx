import { LegalPage } from "./LegalPage";
import type { NativeRouteProps } from "./registry";

export function PrivacyPage(props: NativeRouteProps) {
  return <LegalPage {...props} />;
}
