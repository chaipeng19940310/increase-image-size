// The words the site's own code writes, in every language the site serves.
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: the tool's labels, buttons, progress and result states, error
// messages, aria-labels, the header's and footer's own words. A component
// never writes a sentence inline.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // chrome
  menuOpen: "Open menu",
  chipExactKilobyte: "Exact kilobyte target",
  chipWidthHeight: "Width & height limits",
  chipFormats: "PNG, JPEG, WebP",
  chipInBrowser: "Runs in your browser",
  proofLabel: "Checked receipt",
  proofPass: "Pass",
  faqTitle: "Questions people ask",
  closingTitle: "Have the receipt before you upload",
  closingLead: "Download the checked sample, or bring your own picture to the tool above and get the same receipt for it.",
  closingDownload: "Download the checked sample image",
  menuClose: "Close menu",
  skipToTool: "Skip to the tool",
  guidesMenu: "Guides",

  // tool: input
  toolChooseImage: "Choose image",
  toolChooseImageHint: "PNG, JPEG or WebP, up to 50 MB. Your photo never leaves this page.",
  toolDropHere: "Drop the image here, or",
  toolFileSelected: "Selected",
  toolReplaceImage: "Replace image",
  toolSampleImage: "Try a sample image",

  // tool: fields
  fieldMinimum: "Minimum",
  fieldTarget: "Target",
  fieldMaximum: "Maximum",
  fieldUnit: "Unit",
  fieldWidth: "Width",
  fieldHeight: "Height",
  fieldKeepOriginal: "Keep original",
  fieldFormat: "Format",
  fieldOptional: "Optional — leave blank to skip",
  fieldPixels: "px",

  // format and unit option labels
  formatOriginal: "Keep original",
  formatPng: "PNG",
  formatJpeg: "JPEG",
  formatWebp: "WebP",
  unitKb: "KB",
  unitMb: "MB",

  // tool: primary button states
  startNotReady: "Choose an image first",
  startReady: "Increase image size",
  startWorking: "Working…",

  // tool: progress
  progressReading: "Reading the image",
  progressScaling: "Scaling to the target size",
  progressEncoding: "Encoding the result",
  progressVerifying: "Verifying against the limits",

  // tool: result receipt
  resultTitle: "Result",
  resultActualSize: "Actual size",
  resultDimensions: "Dimensions",
  resultFormat: "Format",
  resultPass: "Pass",
  resultMiss: "Not met",
  resultOverall: "Overall",
  resultDownload: "Download image",
  resultReset: "Start over",

  // tool: errors
  errorNotImage: "That file is not an image. Choose a PNG, JPEG or WebP file.",
  errorTooLarge: "This file is over {limit}. Pick a smaller one.",
  errorNoTarget: "Add a target size, or clear it to keep the original file size.",
  errorMinMax: "Maximum must not be smaller than the minimum.",
  errorFailed: "The image could not be processed. Try another file or reload the page.",

  // contact form
  contactIdle: "",
  contactSending: "Sending your message…",
  contactStored: "Thank you — your message is stored and we will reply by email.",
  contactTooMany: "You have sent several messages in a row. Please wait a minute and try again.",
  contactFailed: "The message could not be sent. Please try again in a moment.",
  contactEmailLabel: "Your email (for the reply)",
  contactMessageLabel: "Your message",
  contactPlaceholder: "What were you resizing, and what went wrong?",
  contactSend: "Send message",
}

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code. The site serves
 * English only, so this stays empty until a second locale ships. */
const translations: Record<string, Partial<UiStrings>> = {};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.errorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
