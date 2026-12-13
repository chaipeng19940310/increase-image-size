import { drawImageSize, encodeImageSize, type ImageSizeRender } from "./image-size-render";

self.onmessage = async ({ data }: MessageEvent<{ file: File; options: ImageSizeRender }>) => {
  const { file, options } = data;
  try {
    if (typeof OffscreenCanvas === "undefined" || typeof createImageBitmap === "undefined" ||
        typeof OffscreenCanvas.prototype.convertToBlob !== "function") {
      self.postMessage({ kind: "unsupported" });
      return;
    }
    const canvas = new OffscreenCanvas(options.width, options.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    const bitmap = await createImageBitmap(file);
    try {
      drawImageSize(context, bitmap, bitmap.width, bitmap.height, options);
    } finally {
      bitmap.close();
    }
    const blob = await encodeImageSize(options,
      (quality) => canvas.convertToBlob({ type: options.mime, quality }),
      (pass) => self.postMessage({ kind: "progress", pass }),
    );
    canvas.width = canvas.height = 0;
    const result = await createImageBitmap(blob);
    const { width, height } = result;
    result.close();
    self.postMessage({ kind: "result", blob, width, height });
  } catch {
    self.postMessage({ kind: "error" });
  }
};
