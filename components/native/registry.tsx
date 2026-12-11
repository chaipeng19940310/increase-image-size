import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import { HomePage } from "./HomePage";
import { AboutPage } from "./AboutPage";
import { ContactPage } from "./ContactPage";
import { CookiesPage } from "./CookiesPage";
import { HowToMakeImagesBiggerPage } from "./HowToMakeImagesBiggerPage";
import { IncreaseImageSizeInKbPage } from "./IncreaseImageSizeInKbPage";
import { IncreaseResolutionOfImagePage } from "./IncreaseResolutionOfImagePage";
import { PricingPage } from "./PricingPage";
import { PrivacyPage } from "./PrivacyPage";
import { RefundPage } from "./RefundPage";
import { TermsPage } from "./TermsPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/about/": AboutPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/how-to-make-images-bigger/": HowToMakeImagesBiggerPage,
  "/increase-image-size-in-kb/": IncreaseImageSizeInKbPage,
  "/increase-resolution-of-image/": IncreaseResolutionOfImagePage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/terms/": TermsPage,
};

