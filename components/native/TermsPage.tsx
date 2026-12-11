import { LegalPage } from "./LegalPage";
import type { NativeRouteProps } from "./registry";

export function TermsPage(props: NativeRouteProps) {
  return <LegalPage {...props} />;
}
