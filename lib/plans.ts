// What the pricing page and the paywalls say, in one place: the numbers from
// the pricing contract and the words around them. The page and the tool read
// the same entries, so a price cannot drift between the home, the cards and
// the checkout.
export type PlanTier = {
  id: "free" | "pro";
  name: string;
  price: string;
  period: string;
  note?: string;
  checkout: string | null;
  limits: { imagesPerMonth: number; imagesPerBatch: number; maxFileMb: number; presets: number };
  highlights: string[];
};

export const FREE_MAX_BYTES = 25 * 1024 * 1024;
export const PRO_MAX_BYTES = 50 * 1024 * 1024;

export const PLANS: PlanTier[] = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    period: "forever",
    checkout: null,
    limits: { imagesPerMonth: 300, imagesPerBatch: 1, maxFileMb: 25, presets: 0 },
    highlights: [
      "Hit any KB or MB target on one JPEG, PNG or WebP, right in your browser",
      "No sign-in, no watermark, no email: the file never leaves your device",
      "Up to 300 images a month, one at a time",
      "Form presets (50 KB, 100 KB, 200 KB, 500 KB, 1 MB, 2 MB) one tap on every run",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$9",
    period: "a month",
    note: "Or $90 a year: $7.50 a month, save 17%.",
    checkout: "/api/pay/checkout?plan=pro",
    limits: { imagesPerMonth: 1000, imagesPerBatch: 25, maxFileMb: 50, presets: 20 },
    highlights: [
      "Run up to 25 photos in one go, each with its own KB or MB target, and leave with a single ZIP",
      "Your form targets stay saved, so the next 50 KB photo or 200 KB signature is one tap",
      "Up to 1,000 images a month and files up to 50 MB each",
      "A reply from the person who runs the tool within one business day, by email",
    ],
  },
];

export const ENTRY_PLAN = PLANS[1] as PlanTier;

export const ANNUAL = {
  id: "pro-annual",
  price: "$90",
  period: "a year",
  monthly: "$7.50 a month",
  saving: "save 17%",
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
  save: "save 17%",
  recommended: "Recommended",
  freeCta: "Start with the free tool",
  freeNote: "No account needed.",
  proCtaMonthly: "Get Pro — $9 a month",
  proCtaAnnual: "Get Pro — $90 a year",
  proTerms: "Renews monthly at $9 until you cancel. Cancel any time from the billing link in your receipt; see the refund terms.",
  proTermsAnnual: "Renews yearly at $90 until you cancel. Cancel any time from the billing link in your receipt; see the refund terms.",
  compareHeading: "What changes with Pro",
  faqHeading: "Questions",
};

export const COMPARE_ROWS: { label: string; free: string; pro: string }[] = [
  { label: "Images a month", free: "300", pro: "1,000" },
  { label: "Images in one run", free: "1", pro: "25" },
  { label: "Largest file", free: "25 MB", pro: "50 MB" },
  { label: "Saved form presets", free: "None", pro: "20" },
  { label: "One ZIP for the batch", free: "—", pro: "Yes" },
  { label: "Email reply", free: "—", pro: "One business day" },
];

/** The entry offer the paywall cards in the tool render. */
export const ENTRY_OFFER = {
  id: "pro-monthly",
  tierId: "pro",
  button: "Get Pro — $9 a month",
  terms: "$9 a month, renews monthly until you cancel.",
  href: "/api/pay/checkout?plan=pro",
};
