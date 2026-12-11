// The words the site's own code writes, in every language the site serves.
//
// A page (a server component) calls uiStringsFor(language) and passes the
// object to its client components as props, so a client component never reads
// lib/site-config and every string a visitor sees has one home.
//
// Placeholders are written {likeThis} and filled with `fill`.

export type Language = "en";

export type UiStrings = {
  /** Chrome */
  skipToContent: string;
  menu: string;
  primaryNav: string;
  footerNav: string;
  home: string;
  brandTagline: string;
  footerSmall: string;

  /** The tool's frame */
  toolHeading: string;
  dropTitle: string;
  dropHint: string;
  chooseFile: string;
  addAnother: string;
  removeFile: string;
  noFile: string;
  fileOne: string;
  fileMany: string;

  /** Targets */
  targetLabel: string;
  targetHint: string;
  unitLabel: string;
  unitKB: string;
  unitMB: string;
  presetsLabel: string;
  exampleTry: string;
  exampleLoading: string;
  exampleCredit: string;
  exampleFailed: string;
  preset50: string;
  preset100: string;
  preset200: string;
  preset1mb: string;
  pixelLegend: string;
  pixelNote: string;
  widthLabel: string;
  heightLabel: string;

  /** The primary action, in its four states */
  runMissingFile: string;
  runMissingTarget: string;
  runReady: string;
  runWorking: string;
  runAgain: string;

  /** The result */
  docketLabel: string;
  docketIdle: string;
  docketWorking: string;
  rowTarget: string;
  rowBefore: string;
  rowAfter: string;
  rowPixels: string;
  rowFormat: string;
  verdictMet: string;
  verdictShort: string;
  verdictAlready: string;
  verdictAlreadyNote: string;
  download: string;
  downloadZip: string;
  startAgain: string;
  pixelsWarning: string;

  /** Errors, each written beside the control that caused it */
  errNotImage: string;
  errTooLarge: string;
  errTarget: string;
  errPixels: string;
  errEncode: string;
  errRead: string;
  errBatch: string;
  errNoFiles: string;

  /** The pricing contract's cards */
  limitTitle: string;
  limitWorkaround: string;
  planFreeLabel: string;
  planProLabel: string;
  limitUnitOne: string;
  limitUnitMany: string;
  offerResultTitle: string;
  offerExportTitle: string;
  notNow: string;

  /** Page furniture this site's own code writes */
  backToTool: string;
  presetTableNote: string;
  faqHeading: string;
  closingHeading: string;
  closingLine: string;

  /** The pricing page */
  priceMonthly: string;
  priceAnnual: string;
  perMonth: string;
  perYear: string;
  annualSaving: string;
  freePlanName: string;
  freePrice: string;
  checkoutPro: string;
  recommended: string;
  planLimitsHeading: string;

  /** Lines the written pages add around the approved copy */
  sizeAnImage: string;
  openTheTool: string;
  onThisPage: string;
  questions: string;
  lastUpdated: string;

  /** The contact form */
  contactEmail: string;
  contactMessage: string;
  contactMessageHint: string;
  contactSend: string;
  contactSendingButton: string;
  contactSending: string;
  contactSent: string;
  contactError: string;
};

const en: UiStrings = {
  skipToContent: "Skip to the tool",
  menu: "Menu",
  primaryNav: "Primary",
  footerNav: "Site",
  home: "Increase Image Size",
  brandTagline: "Raise a file to the exact KB a form wants",
  footerSmall: "Increase Image Size raises a JPEG, PNG or WebP file to the exact size a form asks for, on your own device.",

  toolHeading: "The image size tool",
  dropTitle: "Drop your image here",
  dropHint: "A JPEG, PNG or WebP up to 25 MB, from a phone or a computer",
  chooseFile: "Choose a file",
  exampleTry: "Or try an example photo",
  exampleLoading: "Loading the example…",
  exampleCredit:
    "Example: Claude Monet, The Water-Lily Pond (National Gallery, London), public domain —",
  exampleFailed: "The example photo could not be loaded. Choose your own file instead.",
  addAnother: "Add another",
  removeFile: "Remove",
  noFile: "No file yet",
  fileOne: "1 file ready",
  fileMany: "{count} files ready",

  targetLabel: "Target file size",
  targetHint: "The KB or MB number the form states",
  unitLabel: "Unit",
  unitKB: "KB",
  unitMB: "MB",
  presetsLabel: "Common form limits",
  preset50: "50 KB",
  preset100: "100 KB",
  preset200: "200 KB",
  preset1mb: "1 MB",
  pixelLegend: "Pixel size (optional)",
  pixelNote: "Raising the pixels makes the picture bigger, not clearer. Leave both empty to keep the pixels you have.",
  widthLabel: "Width in pixels",
  heightLabel: "Height in pixels",

  runMissingFile: "Add an image first",
  runMissingTarget: "Type the KB or MB target",
  runReady: "Raise it to {target}",
  runWorking: "Measuring and padding…",
  runAgain: "Raise it again",

  docketLabel: "Weight ticket",
  docketIdle: "Your measurement prints here once you add an image and name a target.",
  docketWorking: "Padding the file up to {target}, byte for byte.",
  rowTarget: "Target",
  rowBefore: "File before",
  rowAfter: "File after",
  rowPixels: "Pixels",
  rowFormat: "Format",
  verdictMet: "Target met",
  verdictShort: "Short of target",
  verdictAlready: "Already over the target",
  verdictAlreadyNote:
    "Your file is already bigger than that target, so it comes back exactly as you gave it. Pick a larger target to grow it.",
  download: "Download the file",
  downloadZip: "Download the zip",
  startAgain: "Start again",
  pixelsWarning: "The pixels changed; the picture is scaled, not sharper.",

  errNotImage: "That file is not a JPEG, PNG or WebP image.",
  errTooLarge: "That file is over the free limit of 25 MB. Pick a smaller file.",
  errTarget: "Type a target of at least 1 KB.",
  errPixels: "Type a width or height of at least 1 pixel, or leave both empty.",
  errEncode: "This browser could not write that format. Try a JPEG instead.",
  errRead: "That file could not be read. Try another copy of it.",
  errBatch: "Free takes one image per run.",
  errNoFiles: "Add an image first.",

  limitTitle: "One image per run on Free",
  limitWorkaround: "Raise the first image now, then run the next one after it.",
  planFreeLabel: "Free",
  planProLabel: "Pro",
  limitUnitOne: "image per run",
  limitUnitMany: "images per run",
  offerResultTitle: "Doing this for a queue of people?",
  offerExportTitle: "Need every file at once?",
  notNow: "Not now",

  backToTool: "Raise an image now",
  presetTableNote: "The limits upload forms repeat most often.",
  faqHeading: "Questions people ask",
  closingHeading: "Raise a file to the KB a form wants",
  closingLine: "The tool is at the top of this page, and the file never leaves your device.",

  priceMonthly: "Monthly",
  priceAnnual: "Yearly",
  perMonth: "a month",
  perYear: "a year",
  annualSaving: "Save {amount} a year",
  freePlanName: "Free",
  freePrice: "Free",
  checkoutPro: "Get Pro",
  recommended: "Most people pick this",
  planLimitsHeading: "What each plan allows",

  sizeAnImage: "Raise an image now",
  openTheTool: "Open the image size tool",
  onThisPage: "On this page",
  questions: "Questions",
  lastUpdated: "Last updated",

  contactEmail: "Your email address",
  contactMessage: "Your message",
  contactMessageHint: "Which image, which form asked for it, and what the tool showed.",
  contactSend: "Send the message",
  contactSendingButton: "Sending…",
  contactSending: "Sending your message to the site…",
  contactSent: "Your message was stored and has reached the person who runs the site. A reply comes by email, usually within two working days.",
  contactError: "That message did not go through. Check the email address and try once more.",
};

export function uiStringsFor(_language?: string): UiStrings {
  return en;
}

/** Fill a {placeholder} in a string from the table. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));
}
