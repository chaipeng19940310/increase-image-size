"use client";

import dynamic from "next/dynamic";

// The static route registry shares one Next entry. Split here, on the client
// side of the boundary, while keeping SSR for both interactive pages.
export const ImageSizeTool = dynamic(() => import("./ImageSizeTool"));
export const PricingPage = dynamic(() => import("./PricingPage").then(m => m.PricingPage));
