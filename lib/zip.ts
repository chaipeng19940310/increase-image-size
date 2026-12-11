// Byte helpers with no browser and no Node in them: a CRC-32 table and a
// stored (uncompressed) ZIP writer, so a batch of finished images comes back
// as one file the browser downloads on the device it was made on.

const TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/** The CRC-32 PNG, ZIP and RIFF chunks are checked with. */
export function crc32(bytes: Uint8Array, seed = 0): number {
  let c = (seed ^ 0xffffffff) >>> 0;
  for (let i = 0; i < bytes.length; i += 1) c = TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export type ZipEntry = { name: string; bytes: Uint8Array };

const encoder = new TextEncoder();

function writeU16(view: DataView, at: number, value: number) {
  view.setUint16(at, value & 0xffff, true);
}

function writeU32(view: DataView, at: number, value: number) {
  view.setUint32(at, value >>> 0, true);
}

/**
 * A ZIP of stored entries (method 0), which every unzip tool opens. Images are
 * already compressed, so storing them costs nothing a visitor notices.
 */
export function createZip(entries: readonly ZipEntry[]): Uint8Array {
  const names = entries.map((entry) => encoder.encode(entry.name));
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;
  // 1980-01-01 00:00, the DOS epoch: the archive carries no claim about when it was made.
  const time = 0;
  const date = 0x0021;

  entries.forEach((entry, index) => {
    const name = names[index];
    const crc = crc32(entry.bytes);
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    writeU32(lv, 0, 0x04034b50);
    writeU16(lv, 4, 20);
    writeU16(lv, 6, 0x0800);
    writeU16(lv, 8, 0);
    writeU16(lv, 10, time);
    writeU16(lv, 12, date);
    writeU32(lv, 14, crc);
    writeU32(lv, 18, entry.bytes.length);
    writeU32(lv, 22, entry.bytes.length);
    writeU16(lv, 26, name.length);
    writeU16(lv, 28, 0);
    local.set(name, 30);
    localParts.push(local, entry.bytes);

    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    writeU32(cv, 0, 0x02014b50);
    writeU16(cv, 4, 20);
    writeU16(cv, 6, 20);
    writeU16(cv, 8, 0x0800);
    writeU16(cv, 10, 0);
    writeU16(cv, 12, time);
    writeU16(cv, 14, date);
    writeU32(cv, 16, crc);
    writeU32(cv, 20, entry.bytes.length);
    writeU32(cv, 24, entry.bytes.length);
    writeU16(cv, 28, name.length);
    writeU16(cv, 30, 0);
    writeU16(cv, 32, 0);
    writeU16(cv, 34, 0);
    writeU16(cv, 36, 0);
    writeU32(cv, 38, 0);
    writeU32(cv, 42, offset);
    central.set(name, 46);
    centralParts.push(central);

    offset += local.length + entry.bytes.length;
  });

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  writeU32(ev, 0, 0x06054b50);
  writeU16(ev, 4, 0);
  writeU16(ev, 6, 0);
  writeU16(ev, 8, entries.length);
  writeU16(ev, 10, entries.length);
  writeU32(ev, 12, centralSize);
  writeU32(ev, 16, offset);
  writeU16(ev, 20, 0);

  const total = offset + centralSize + end.length;
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of localParts) {
    out.set(part, at);
    at += part.length;
  }
  for (const part of centralParts) {
    out.set(part, at);
    at += part.length;
  }
  out.set(end, at);
  return out;
}
