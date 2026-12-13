import { padToSize } from "./image-pad";

export type ImageSizeRender = {
  width: number;
  height: number;
  exact: boolean;
  mime: string;
  kbBytes: number;
};

export function drawImageSize(
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  image: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  { width, height, exact }: ImageSizeRender,
) {
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  if (exact) {
    // Cover the requested box with a centered crop, without stretching.
    const scale = Math.max(width / sourceWidth, height / sourceHeight);
    const sw = Math.min(sourceWidth, width / scale);
    const sh = Math.min(sourceHeight, height / scale);
    context.drawImage(image, (sourceWidth - sw) / 2, (sourceHeight - sh) / 2, sw, sh, 0, 0, width, height);
  } else {
    context.drawImage(image, 0, 0, width, height);
  }
}

export async function encodeImageSize(
  { mime, kbBytes }: ImageSizeRender,
  encode: (quality: number) => Promise<Blob>,
  onPass: (pass: number) => void,
) {
  let pass = 0;
  for (const quality of [0.92, 0.96, 0.99]) {
    onPass(++pass);
    const blob = await encode(quality);
    if (!blob.size || blob.type !== mime) throw new Error("Image encoding failed");
    // Pixel-only targets are done after one encode. Only a KB minimum can
    // require higher quality or padding, and all passes reuse the same draw.
    if (blob.size >= kbBytes) return blob;
    if (mime === "image/png" || quality === 0.99) {
      return (await padToSize(blob, kbBytes, mime)) ?? blob;
    }
  }
  throw new Error("Image encoding failed");
}
