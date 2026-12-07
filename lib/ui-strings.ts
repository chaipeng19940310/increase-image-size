// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, states and errors, the chrome's words,
// the contact form. A page passes uiStringsFor(language) to its client tools
// as props; a client component never imports lib/site-config.

export type SizeToolStrings = {
  dropLabel: string;
  dropHint: string;
  chooseFile: string;
  changeFile: string;
  noFile: string;
  minLabel: string;
  targetLabel: string;
  maxLabel: string;
  unitLabel: string;
  kb: string;
  mb: string;
  widthLabel: string;
  heightLabel: string;
  px: string;
  formatLabel: string;
  keepOriginal: string;
  jpeg: string;
  png: string;
  webp: string;
  checkLabel: string;
  notReadyNoFile: string;
  workingLabel: string;
  workingLine: string;
  resultHeading: string;
  errNoFile: string;
  errRange: string;
  errUnreachable: string;
  errRead: string;
  encodingAt: string;
  rowFormat: string;
  rowSize: string;
  rowDimensions: string;
  rowQuality: string;
  pass: string;
  warnAboveMax: string;
  warnNearMin: string;
  sizeExplain: string;
  download: string;
  startOver: string;
  privacyLine: string;
  offerTitle: string;
  offerBullets: string[];
  offerButton: string;
  offerTerms: string;
};

export type EnlargerStrings = {
  dropLabel: string;
  dropHint: string;
  chooseFile: string;
  changeFile: string;
  noFile: string;
  scaleLabel: string;
  widthLabel: string;
  px: string;
  formatLabel: string;
  checkLabel: string;
  notReadyNoFile: string;
  workingLabel: string;
  workingLine: string;
  resultHeading: string;
  errNoFile: string;
  errRange: string;
  errRead: string;
  rowBefore: string;
  rowSize: string;
  rowAfter: string;
  rowMethod: string;
  methodSmooth: string;
  methodExact: string;
  pass: string;
  download: string;
  startOver: string;
  privacyLine: string;
  offerTitle: string;
  offerBullets: string[];
  offerButton: string;
  offerTerms: string;
};

export type ChromeStrings = {
  skip: string;
  openMenu: string;
  closeMenu: string;
  home: string;
};

export type ContactStrings = {
  name: string;
  namePlaceholder: string;
  email: string;
  message: string;
  send: string;
  sending: string;
  sent: string;
  failed: string;
  errEmail: string;
  errMessage: string;
};

export type EnglishUiStrings = {
  chrome: ChromeStrings;
  sizeTool: SizeToolStrings;
  enlarger: EnlargerStrings;
  contact: ContactStrings;
};

export const englishStrings: EnglishUiStrings = {
  chrome: {
    skip: "Skip to content",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    home: "Increase Image Size home",
  },
  sizeTool: {
    dropLabel: "Choose a picture",
    dropHint: "JPEG, PNG or WebP · up to 30 MB · never leaves your device",
    chooseFile: "Choose a picture",
    changeFile: "Change picture",
    noFile: "No picture chosen yet",
    minLabel: "Minimum",
    targetLabel: "Target",
    maxLabel: "Maximum",
    unitLabel: "Unit",
    kb: "KB",
    mb: "MB",
    widthLabel: "Width",
    heightLabel: "Height",
    px: "px",
    formatLabel: "Output format",
    keepOriginal: "Same as input",
    jpeg: "JPEG",
    png: "PNG",
    webp: "WebP",
    checkLabel: "Resize to fit and download",
    notReadyNoFile: "Choose a picture first",
    workingLabel: "Fitting…",
    workingLine: "Re-encoding at different qualities to land inside your range…",
    encodingAt: "Encoding at {quality}% quality…",
    resultHeading: "Verification report",
    errNoFile: "Choose a picture first, then run the check.",
    errRange: "Minimum cannot exceed the target, and the target cannot exceed the maximum.",
    errUnreachable:
      "Minimum size of {minimum} cannot be reached: this picture at its largest settings still encodes far smaller. Remove or lower the minimum and try again.",
    errRead: "This file could not be read as an image. Try a JPEG, PNG or WebP.",
    rowFormat: "Format",
    rowSize: "File size",
    rowDimensions: "Dimensions",
    rowQuality: "JPEG quality used",
    pass: "Pass",
    warnAboveMax: "Above maximum — no quality lands inside the range; this is the smallest result",
    warnNearMin: "Just under the minimum — the format cannot reach it exactly",
    sizeExplain: "Checked against your minimum, target and maximum",
    download: "Download",
    startOver: "Check another picture",
    privacyLine: "Runs in your browser — the picture is never uploaded.",
    offerTitle: "Doing this every week?",
    offerBullets: [
      "Save your minimum/target/maximum as reusable presets",
      "Up to 200 size-verification reports a month",
      "Batch-checked sizes with one report you can hand to a client",
    ],
    offerButton: "Go Pro — $9/month",
    offerTerms: "Cancel anytime from your account.",
  },
  enlarger: {
    dropLabel: "Choose a picture",
    dropHint: "JPEG, PNG or WebP · up to 30 MB · never leaves your device",
    chooseFile: "Choose a picture",
    changeFile: "Change picture",
    noFile: "No picture chosen yet",
    scaleLabel: "Enlarge by",
    widthLabel: "Or set exact width",
    px: "px",
    formatLabel: "Output format",
    checkLabel: "Enlarge and download",
    notReadyNoFile: "Choose a picture first",
    workingLabel: "Enlarging…",
    workingLine: "Resampling pixels at the new size…",
    resultHeading: "Enlargement report",
    errNoFile: "Choose a picture first, then enlarge it.",
    errRange: "Exact width must be between 16 and 20000 px.",
    errRead: "This file could not be read as an image. Try a JPEG, PNG or WebP.",
    rowBefore: "Original size",
    rowSize: "File size",
    rowAfter: "Enlarged size",
    rowMethod: "Method",
    methodSmooth: "Smooth resample",
    methodExact: "Exact width",
    pass: "Pass",
    download: "Download",
    startOver: "Enlarge another picture",
    privacyLine: "Runs in your browser — the picture is never uploaded.",
    offerTitle: "Enlarging client work?",
    offerBullets: [
      "Save scale and width as reusable presets",
      "Up to 200 enlargement reports a month",
      "One repeatable workflow you can hand to a teammate",
    ],
    offerButton: "Go Pro — $9/month",
    offerTerms: "Cancel anytime from your account.",
  },
  contact: {
    name: "Your name",
    namePlaceholder: "Alex",
    email: "Email for the reply",
    message: "Message",
    send: "Send message",
    sending: "Sending…",
    sent: "Thanks — your message is stored and we will reply by email.",
    failed: "The message could not be stored. Please try again.",
    errEmail: "Enter the email we should reply to.",
    errMessage: "Write a short message first.",
  },
};

export function uiStringsFor(language: string): EnglishUiStrings {
  // The site serves English only today; the shape keeps a second language a
  // data change, not a code change.
  return englishStrings;
}

export const englishUiStrings = englishStrings;
