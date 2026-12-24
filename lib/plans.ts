// What the pricing page, the paywall cards and the tool say about plans, in
// one place: the numbers from the pricing contract (also served by
// GET /api/pay/plan), so a price cannot drift between the home page, the
// cards, the tool and the checkout.
export type PlanTier = {
  id: "free" | "pro";
  name: string;
  price: string;
  period: string;
  note?: string;
  checkout: string | null;
  limits: {
    imagesPerTask: number;
    imagesPerMonth: number;
    maxFileMb: number;
    presets: number;
    reportsPerMonth: number;
  };
  highlights: string[];
};

export const FREE_MAX_BYTES = 25 * 1024 * 1024;
export const PRO_MAX_BYTES = 100 * 1024 * 1024;

export const PLANS: PlanTier[] = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    period: "forever",
    checkout: null,
    limits: { imagesPerTask: 1, imagesPerMonth: 0, maxFileMb: 25, presets: 0, reportsPerMonth: 0 },
    highlights: [
      "Hit any KB or MB target on one JPEG, PNG or WebP, right in your browser",
      "No sign-in, no watermark, no email: the file never leaves your device",
      "One image per task, up to 25 MB",
      "Quick targets (50 KB, 100 KB, 200 KB, 500 KB, 1 MB, 2 MB) one tap on every run",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$9",
    period: "a month",
    note: "Or $90 a year: $7.50 a month, save $18.",
    checkout: "/api/pay/checkout?plan=pro",
    limits: { imagesPerTask: 30, imagesPerMonth: 300, maxFileMb: 100, presets: 10, reportsPerMonth: 300 },
    highlights: [
      "Up to 30 images per task and 300 images a month — a season of forms in one sitting",
      "Save 10 presets, so a recurring form's targets are one tap",
      "Files up to 100 MB each, and 300 size reports a month",
      "Cancel from your account at any time; full refund within 14 days",
    ],
  },
];

export const ENTRY_PLAN = PLANS[1] as PlanTier;

export const ANNUAL = {
  id: "pro-annual",
  price: "$90",
  period: "a year",
  monthly: "$7.50 a month",
  saving: "save $18 a year",
  billed: "billed $90 yearly",
  checkout: "/api/pay/checkout?plan=pro-annual",
};

/** The pricing page's own words, kept beside the numbers they label. */
export const PRICING_COPY = {
  billingLegend: "Billing period",
  monthlyNote: "$9 billed monthly",
  monthly: "Monthly",
  annual: "Annual",
  perMonth: "a month",
  billed: "billed $90 yearly",
  save: "save $18",
  recommended: "Recommended",
  freeCta: "Start with the free tool",
  freeNote: "No account needed.",
  proCtaMonthly: "Get Pro — $9/month",
  proCtaAnnual: "Get Pro — $90 a year",
  proTerms: "Renews monthly at $9 until you cancel. Full refund within 14 days.",
  proTermsAnnual: "Renews yearly at $90 until you cancel. Full refund within 14 days.",
  compareHeading: "What changes with Pro",
  faqHeading: "Questions",
  managePortal: "Manage billing",
  manageNote: "Already have Pro? Your plan, invoices and cancellation live in the billing portal.",
};

export const COMPARE_ROWS: { label: string; free: string; pro: string }[] = [
  { label: "Price", free: "$0", pro: "$9 a month, or $90 a year" },
  { label: "Images per task", free: "1", pro: "30" },
  { label: "Images a month", free: "—", pro: "300" },
  { label: "Saved presets", free: "None", pro: "10" },
  { label: "Size reports a month", free: "None", pro: "300" },
  { label: "Largest file", free: "25 MB", pro: "100 MB" },
];

/** The entry offer the paywall cards in the tool render. */
export const ENTRY_OFFER = {
  id: "pro-monthly",
  tierId: "pro",
  button: "Get Pro — $9/month",
  terms: "$9 a month, renews monthly until you cancel. Full refund within 14 days.",
  href: "/api/pay/checkout?plan=pro",
};

/** The same tier on annual billing, for the pricing page's yearly variant. */
export const ANNUAL_OFFER = {
  id: "pro-annual",
  tierId: "pro",
  button: "Get Pro — $90 a year",
  terms: "$90 a year, renews yearly until you cancel. Full refund within 14 days.",
  href: "/api/pay/checkout?plan=pro-annual",
};
