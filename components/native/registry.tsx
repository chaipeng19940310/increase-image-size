import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import { HomePage } from "./HomePage";
import { AboutPage } from "./AboutPage";
import { ContactPage } from "./ContactPage";
import { CookiesPage } from "./CookiesPage";
import { ImageEnlargerWithoutLosingQualityPage } from "./ImageEnlargerWithoutLosingQualityPage";
import { IncreaseImageSizeInKbPage } from "./IncreaseImageSizeInKbPage";
import { HowToMakeImagesBiggerPage } from "./HowToMakeImagesBiggerPage";
import { IncreaseResolutionOfImagePage } from "./IncreaseResolutionOfImagePage";
import { PricingPage } from "./RouteClients";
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
  "/image-enlarger-without-losing-quality/": ImageEnlargerWithoutLosingQualityPage,
  "/increase-image-size-in-kb/": IncreaseImageSizeInKbPage,
  "/how-to-make-images-bigger/": HowToMakeImagesBiggerPage,
  "/increase-resolution-of-image/": IncreaseResolutionOfImagePage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/terms/": TermsPage,
};

