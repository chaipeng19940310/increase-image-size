// The size engine: read an image file, measure it, and hand back the same
// pixels in a file that weighs what a form asked for. Everything here runs on
// plain bytes, so it works in the browser and in a Node measurement script
// without a canvas or a server.
//
// How a file grows without a pixel changing: JPEG, PNG and WebP all carry
// optional blocks a viewer skips. A JPEG comment segment, a PNG tEXt chunk and
// a RIFF JUNK chunk hold as many bytes as we ask for, so the finished file
// lands on the target byte for byte and every viewer still draws the picture.

import { crc32 } from "./zip";

export type ImageFormat = "jpeg" | "png" | "webp";

export const FORMAT_LABEL: Record<ImageFormat, string> = { jpeg: "JPEG", png: "PNG", webp: "WebP" };
export const FORMAT_MIME: Record<ImageFormat, string> = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
export const FORMAT_EXT: Record<ImageFormat, string> = { jpeg: "jpg", png: "png", webp: "webp" };

export const KB = 1024;
export const MB = 1024 * 1024;

export type Dimensions = { width: number; height: number };

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function ascii(bytes: Uint8Array, at: number, length: number): string {
  let out = "";
  for (let i = at; i < at + length && i < bytes.length; i += 1) out += String.fromCharCode(bytes[i]);
  return out;
}

function u16be(bytes: Uint8Array, at: number): number {
  return (bytes[at] << 8) | bytes[at + 1];
}

function u32be(bytes: Uint8Array, at: number): number {
  return ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
}

function u16le(bytes: Uint8Array, at: number): number {
  return bytes[at] | (bytes[at + 1] << 8);
}

function u32le(bytes: Uint8Array, at: number): number {
  return (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;
}

/** The format from the file's own first bytes, never from its name. */
export function sniffFormat(bytes: Uint8Array): ImageFormat | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.length >= 8 && PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) return "png";
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "webp";
  return null;
}

/** The pixel dimensions a header states, without decoding the image. */
export function readDimensions(bytes: Uint8Array): Dimensions | null {
  const format = sniffFormat(bytes);
  if (format === "png" && bytes.length >= 24) {
    const width = u32be(bytes, 16);
    const height = u32be(bytes, 20);
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (format === "jpeg") {
    let at = 2;
    while (at + 9 < bytes.length) {
      if (bytes[at] !== 0xff) {
        at += 1;
        continue;
      }
      const marker = bytes[at + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        at += 2;
        continue;
      }
      if (marker === 0xd9 || marker === 0xda) break;
      const size = u16be(bytes, at + 2);
      const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isFrame) {
        const height = u16be(bytes, at + 5);
        const width = u16be(bytes, at + 7);
        return width > 0 && height > 0 ? { width, height } : null;
      }
      if (size < 2) break;
      at += 2 + size;
    }
    return null;
  }
  if (format === "webp") {
    const chunk = ascii(bytes, 12, 4);
    if (chunk === "VP8X" && bytes.length >= 30) {
      const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      return { width, height };
    }
    if (chunk === "VP8L" && bytes.length >= 25) {
      const bits = u32le(bytes, 21);
      const width = 1 + (bits & 0x3fff);
      const height = 1 + ((bits >> 14) & 0x3fff);
      return { width, height };
    }
    if (chunk === "VP8 " && bytes.length >= 30) {
      const width = u16le(bytes, 26) & 0x3fff;
      const height = u16le(bytes, 28) & 0x3fff;
      return width > 0 && height > 0 ? { width, height } : null;
    }
  }
  return null;
}

const PAD_TEXT = "Increase Image Size: these bytes are padding, so the file weighs what the form asks for. ";

function padBytes(charIndex: number): number {
  return PAD_TEXT.charCodeAt(charIndex % PAD_TEXT.length);
}

function appendSegments(parts: Uint8Array[], need: number, head: (dataLength: number) => Uint8Array, minimum: number): void {
  let remaining = need;
  let guard = 0;
  while (remaining > 0 && guard < 4096) {
    guard += 1;
    const added = head(remaining);
    if (!added.length) break;
    parts.push(added);
    remaining -= added.length;
    if (added.length < minimum) break;
  }
}

function jpegSegment(dataLength: number): Uint8Array {
  const segment = new Uint8Array(4 + dataLength);
  segment[0] = 0xff;
  segment[1] = 0xfe;
  segment[2] = ((dataLength + 2) >> 8) & 0xff;
  segment[3] = (dataLength + 2) & 0xff;
  for (let i = 0; i < dataLength; i += 1) segment[4 + i] = padBytes(i);
  return segment;
}

function padJpeg(source: Uint8Array, need: number): Uint8Array {
  const parts: Uint8Array[] = [];
  let remaining = need;
  while (remaining > 0) {
    // A comment segment carries at most 65533 bytes of data, four bytes of overhead.
    const dataLength = Math.min(65533, Math.max(0, remaining - 4));
    parts.push(jpegSegment(dataLength));
    remaining -= 4 + dataLength;
  }
  const head = source.subarray(0, 2);
  const out = new Uint8Array(source.length + (need - remaining));
  let at = 0;
  out.set(head, at);
  at += head.length;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  out.set(source.subarray(2), at);
  return out;
}

const PNG_KEYWORD = "Comment"; // 7 bytes plus the NUL separator: 8 bytes of the chunk's 12-byte overhead is the rest.

function pngChunk(textLength: number): Uint8Array {
  const data = new Uint8Array(PNG_KEYWORD.length + 1 + textLength);
  for (let i = 0; i < PNG_KEYWORD.length; i += 1) data[i] = PNG_KEYWORD.charCodeAt(i);
  data[PNG_KEYWORD.length] = 0;
  for (let i = 0; i < textLength; i += 1) data[PNG_KEYWORD.length + 1 + i] = padBytes(i);
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk[4] = 0x74; // t
  chunk[5] = 0x45; // E
  chunk[6] = 0x58; // X
  chunk[7] = 0x74; // t
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}

function padPng(source: Uint8Array, need: number): Uint8Array {
  const overhead = 12 + PNG_KEYWORD.length + 1; // 20 bytes before the text
  const textLength = need >= overhead ? need - overhead : 0;
  const chunk = pngChunk(textLength);
  const insertAt = Math.min(33, source.length); // after the signature and IHDR
  const out = new Uint8Array(source.length + chunk.length);
  out.set(source.subarray(0, insertAt), 0);
  out.set(chunk, insertAt);
  out.set(source.subarray(insertAt), insertAt + chunk.length);
  return out;
}

function padWebp(source: Uint8Array, need: number): Uint8Array {
  // A RIFF JUNK chunk: fourcc, size, data, and one byte of padding when the size is odd.
  let dataLength = 0;
  if (need >= 8) {
    dataLength = (need - 8) % 2 === 0 ? need - 8 : need - 9;
    if (dataLength < 0) dataLength = 0;
  }
  const chunk = new Uint8Array(8 + dataLength + (dataLength % 2));
  chunk[0] = 0x4a; // J
  chunk[1] = 0x55; // U
  chunk[2] = 0x4e; // N
  chunk[3] = 0x4b; // K
  new DataView(chunk.buffer).setUint32(4, dataLength, true);
  for (let i = 0; i < dataLength; i += 1) chunk[8 + i] = padBytes(i);
  const out = new Uint8Array(source.length + chunk.length);
  out.set(source, 0);
  out.set(chunk, source.length);
  new DataView(out.buffer).setUint32(4, out.length - 8, true);
  return out;
}

export type PadResult = {
  /** The whole file. */
  bytes: Uint8Array;
  /** How many bytes it weighs, read back from the array itself. */
  actual: number;
  /** True when the file weighs the target byte for byte. */
  exact: boolean;
  /** Bytes added to the original. */
  added: number;
};

/**
 * Bring a whole image file up to `targetBytes` without touching its pixels.
 * A file already at or over the target comes back unchanged.
 */
export function padToTarget(source: Uint8Array, format: ImageFormat, targetBytes: number): PadResult {
  const need = Math.round(targetBytes) - source.length;
  if (need <= 0) {
    return { bytes: source, actual: source.length, exact: source.length === Math.round(targetBytes), added: 0 };
  }
  const padded = format === "jpeg" ? padJpeg(source, need) : format === "png" ? padPng(source, need) : padWebp(source, need);
  return { bytes: padded, actual: padded.length, exact: padded.length === Math.round(targetBytes), added: padded.length - source.length };
}

/** The bytes a KB or MB figure names (a form's KB is 1024 bytes). */
export function targetBytesFor(value: number, unit: "KB" | "MB"): number {
  return Math.round(value * (unit === "MB" ? MB : KB));
}

const decimal = new Intl.NumberFormat("en-US");

/** "40,960" — the exact figure a byte-level claim is made with. */
export function byteLabel(bytes: number): string {
  return decimal.format(bytes);
}

/** "40.0 KB" or "1.50 MB", from the byte count. */
export function sizeLabel(bytes: number): string {
  if (bytes >= MB) return `${(bytes / MB).toFixed(2)} MB`;
  return `${(bytes / KB).toFixed(1)} KB`;
}

/** "2.44 MB" down to one decimal when the file is big: what a visitor reads first. */
export function shortSize(bytes: number): string {
  if (bytes >= MB) return `${(bytes / MB).toFixed(bytes >= 10 * MB ? 0 : 2)} MB`;
  return `${(bytes / KB).toFixed(0)} KB`;
}
