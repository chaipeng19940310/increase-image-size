// Every word the site's own code writes for a visitor lives here, by key.
// Pages pass uiStringsFor(language) to the client tools as a prop; a client
// component never imports lib/site-config. Copy from content/*.json is
// approved and rendered from there, not from this file.

export const primary = {
  skipToContent: "Skip to content",
  menu: "Menu",
  closeMenu: "Close menu",
  openMenu: "Open menu",
  mainNav: "Main",
  mainMenu: "Main menu",
  morePages: "More pages",
  onThisPage: "On this page",
  faqHeading: "Questions people ask before they start",
  footerRights: "All rights reserved.",
  footerLine: "Images are processed in the browser and are not uploaded.",

  closingTitle: "Increase an image size now",
  closingBody: "Free for one image at a time, and the file never leaves this device.",
  closingCta: "Increase an image",

  chooseFile: "Choose a file",
  changeFile: "Change file",
  dropTitle: "Drop your image here",
  dropHint: "JPEG, PNG or WebP, up to 25 MB. It is read on this device.",
  samplePortrait: "Use the sample portrait",
  samplePortraitHint: "JPEG · 867 × 1,300 px · 81,660 bytes. Sets 50 KB and 800 × 600 px.",

  outputFormat: "Output format",
  moreOptions: "More options",
  formatSame: "Same as the file",
  formatJpeg: "JPEG",
  formatPng: "PNG",
  formatWebp: "WebP",
  minKb: "Minimum file size (KB)",
  minWidth: "Minimum width (px)",
  minHeight: "Minimum height (px)",
  optional: "optional",

  runIdle: "Add an image first",
  runReady: "Process image",
  runWorking: "Processing image",

  stageReading: "Reading the image",
  stageRaising: "Raising the file to your targets",
  stageWriting: "Writing the finished file",

  weight: "Weight",
  pixels: "Pixels",
  format: "Format",
  pass: "PASS",
  fail: "FAIL",

  download: "Download the image",
  again: "Start with another image",

  errNotImage: "That file is not an image",
  errNotImageHint: "Use a JPEG, PNG or WebP. A PDF, a CSV or an iPhone HEIC file cannot be read here.",
  errTooLarge: "That image is over 25 MB",
  errTooLargeHint: "Use a smaller copy of the photo and try again.",
  errUnreadable: "The browser could not read that image",
  errUnreadableHint: "The file may be damaged, or in a format this browser cannot decode.",
  errChooseAnother: "Choose another file",
  errRetry: "Choose another file with the button above, or drop a new one here.",
  errProcess: "The image could not be written at that size",
  errProcessHint: "Try a smaller pixel target, or choose JPEG or WebP as the output format.",

  monthly: "Monthly",
  yearly: "Yearly",
  perMonth: "/month",
  billedYearly: "billed yearly",
  choosePlan: "Choose",
  useFree: "Use the free tool",
  planFreePeriod: "free to use",
  planFreeCta: "Start with a free image",
  planCta: "Choose this plan",
  recommended: "Recommended",

  contactEmailLabel: "Your email",
  contactMessageLabel: "What went wrong, or what you need",
  contactEmailHint: "So we can reply to you.",
  contactMessageHint: "A wrong result, a plan or billing question, or a privacy request.",
  contactSending: "Sending…",
  contactSend: "Send the message",
  contactStored: "Thank you. Your message reached us and we reply by email.",
  contactFailed: "The message could not be sent. Please try again in a moment.",
  contactMissing: "Write a message and your email address so we can reply.",

  consentTitle: "Analytics cookies",
  consentBody: "Page views are counted in aggregate. Google Analytics and Clarity store cookies only if you allow them here.",
  consentAllow: "Allow analytics",
  consentDeny: "Only what is needed",
  consentGranted: "Analytics cookies are allowed in this browser.",
  consentOffState: "Analytics cookies are off in this browser.",
  consentOff: "Turn them off",
  consentPolicy: "Cookies policy",
} as const;

export type UiStringKey = keyof typeof primary;
export type UiStrings = { [K in UiStringKey]: string };

const dictionaries: Record<string, Partial<UiStrings>> = {};

/** The strings for a page in this site's language. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "en").toLowerCase().split("-")[0];
  return { ...primary, ...(dictionaries[code] ?? {}) };
}

export function formatPrice(amount: number, currency: string, language: string): string {
  try {
    return new Intl.NumberFormat(language || "en", {
      style: "currency",
      currency: currency || "USD",
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `$${amount}`;
  }
}

export function formatCount(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  try {
    return new Intl.NumberFormat(language || "en", options).format(value);
  } catch {
    return String(value);
  }
}
