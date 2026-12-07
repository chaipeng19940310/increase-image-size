import type { ComponentType } from "react";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import HomePage from "./HomePage";
import ResolutionPage from "./ResolutionPage";
import PricingPage from "./PricingPage";
import AboutPage from "./AboutPage";
import ContactPage from "./ContactPage";
import PrivacyPage from "./PrivacyPage";
import TermsPage from "./TermsPage";

export type NativeRouteProps = { route: Route; content: PageContent; config: SiteConfig };

const asNative = (c: unknown) => c as ComponentType<NativeRouteProps>;

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": asNative(HomePage),
  "/increase-resolution-of-image/": asNative(ResolutionPage),
  "/pricing/": asNative(PricingPage),
  "/about/": asNative(AboutPage),
  "/contact/": asNative(ContactPage),
  "/privacy/": asNative(PrivacyPage),
  "/terms/": asNative(TermsPage),
};
