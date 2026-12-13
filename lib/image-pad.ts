// Carry a finished image file up to an exact minimum byte size without
// touching one pixel: a JPEG gets comment segments after its start marker, a
// PNG a tEXt chunk and a WebP a JUNK chunk. All three are legal to carry and
// skipped by every decoder, so the file a form measures is still the picture
// the visitor saw. The padded file is decoded once before it is handed back;
// when it does not decode (or the format is not one of the three), the tool
// keeps the file it had and says so in its verdict.

const KEYWORD = "Comment";
const FILL_PHRASE = "Increase Image Size padding, safe to ignore. ";

function ascii(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i) & 0x7f;
  return out;
}

function filler(length: number): Uint8Array {
  const out = new Uint8Array(Math.max(0, length));
  const phrase = ascii(FILL_PHRASE);
  for (let i = 0; i < out.length; i += 1) out[i] = phrase[i % phrase.length];
  return out;
}

function concat(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const part of parts) total += part.length;
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

let crcTable: Uint32Array | null = null;

function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = (crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)) >>> 0;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function padJpeg(src: Uint8Array, need: number): Uint8Array {
  if (src[0] !== 0xff || src[1] !== 0xd8) return src;
  const parts: Uint8Array[] = [src.subarray(0, 2)];
  let left = need;
  while (left > 0) {
    const payload = Math.min(65533, Math.max(0, left - 4));
    const segment = new Uint8Array(4 + payload);
    segment[0] = 0xff;
    segment[1] = 0xfe;
    const length = payload + 2;
    segment[2] = (length >> 8) & 0xff;
    segment[3] = length & 0xff;
    segment.set(filler(payload), 4);
    parts.push(segment);
    left -= segment.length;
  }
  parts.push(src.subarray(2));
  return concat(parts);
}

function padPng(src: Uint8Array, need: number): Uint8Array {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < 8; i += 1) if (src[i] !== signature[i]) return src;
  const keyword = ascii(KEYWORD);
  const parts: Uint8Array[] = [src.subarray(0, 8)];
  let left = need;
  while (left > 0) {
    const overhead = 12 + keyword.length + 1;
    const textLength = Math.max(0, left - overhead);
    const data = new Uint8Array(keyword.length + 1 + textLength);
    data.set(keyword, 0);
    data[keyword.length] = 0;
    data.set(filler(textLength), keyword.length + 1);
    const chunk = new Uint8Array(12 + data.length);
    const view = new DataView(chunk.buffer);
    view.setUint32(0, data.length);
    chunk.set(ascii("tEXt"), 4);
    chunk.set(data, 8);
    view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
    parts.push(chunk);
    left -= chunk.length;
  }
  parts.push(src.subarray(8));
  return concat(parts);
}

function padWebp(src: Uint8Array, need: number): Uint8Array {
  const riff = [0x52, 0x49, 0x46, 0x46];
  for (let i = 0; i < 4; i += 1) if (src[i] !== riff[i]) return src;
  const parts: Uint8Array[] = [src.subarray(0, 12)];
  let left = need;
  while (left > 0) {
    const dataLength = Math.max(0, left - 8);
    const padded = dataLength + (dataLength % 2);
    const chunk = new Uint8Array(8 + padded);
    chunk.set(ascii("JUNK"), 0);
    new DataView(chunk.buffer).setUint32(4, dataLength, true);
    chunk.set(filler(dataLength), 8);
    parts.push(chunk);
    left -= chunk.length;
  }
  parts.push(src.subarray(12));
  const out = concat(parts);
  new DataView(out.buffer).setUint32(4, out.length - 8, true);
  return out;
}

async function decodes(blob: Blob): Promise<boolean> {
  if (typeof document === "undefined") {
    try {
      const bitmap = await createImageBitmap(blob);
      bitmap.close();
      return true;
    } catch {
      return false;
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    const ok = await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), 8000);
      img.onload = () => {
        clearTimeout(timer);
        resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(false);
      };
      img.src = url;
    });
    return ok;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The same picture, carried to at least `minBytes`, or null when it cannot be. */
export async function padToSize(blob: Blob, minBytes: number, mime: string): Promise<Blob | null> {
  if (!minBytes || blob.size >= minBytes) return blob;
  const need = minBytes - blob.size;
  const src = new Uint8Array(await blob.arrayBuffer());
  let out: Uint8Array | null = null;
  if (mime === "image/jpeg") out = padJpeg(src, need);
  else if (mime === "image/png") out = padPng(src, need);
  else if (mime === "image/webp") out = padWebp(src, need);
  if (!out || out.length < minBytes) return null;
  const bytes = out.slice();
  const candidate = new Blob([bytes.buffer as ArrayBuffer], { type: mime });
  return (await decodes(candidate)) ? candidate : null;
}
