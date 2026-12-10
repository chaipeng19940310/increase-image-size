import type { ComponentType } from "react";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import HomePage from "./HomePage";
import ResolutionPage from "./ResolutionPage";
import GuidePage from "./GuidePage";
import KbGuidePage from "./KbGuidePage";
import PricingPage from "./PricingPage";
import AboutPage from "./AboutPage";
import ContactPage from "./ContactPage";
import PrivacyPage from "./PrivacyPage";
import TermsPage from "./TermsPage";

export type NativeRouteProps = { route: Route; content: PageContent; config: SiteConfig };

// Every composed route's own component, keyed by route path. Each one renders
// its approved copy from content/ in order — no placeholder wraps here.
export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/increase-resolution-of-image/": ResolutionPage,
  "/how-to-make-images-bigger/": GuidePage,
  "/increase-image-size-in-kb/": KbGuidePage,
  "/pricing/": PricingPage,
  "/about/": AboutPage,
  "/contact/": ContactPage,
  "/privacy/": PrivacyPage,
  "/terms/": TermsPage,
};
