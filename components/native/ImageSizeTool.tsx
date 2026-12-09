"use client";

import { useRef, useState } from "react";
import { formatMessage } from "@/lib/ui-strings";
import type { UiStrings } from "@/lib/ui-strings";

const KB = 1024;
const MB = KB * KB;
const MAX_DIM = 10000;
const MAX_FILE = 50 * MB;

type Phase = "idle" | "ready" | "working" | "result" | "error";
type Requirement = { label: string; asked: string; actual: string; pass: boolean };
type Outcome = {
  requirements: Requirement[];
  sizeBytes: number;
  width: number;
  height: number;
  formatLabel: string;
  url: string;
  filename: string;
};

function parseNumber(value: string | null): number | null {
  if (value === null || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function formatBytes(bytes: number): string {
  return bytes >= MB ? `${(bytes / MB).toFixed(2)} MB` : `${(bytes / KB).toFixed(1)} KB`;
}

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

async function encode(bitmap: ImageBitmap, width: number, height: number, type: string, quality?: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.drawImage(bitmap, 0, 0, width, height);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("encode"))),
      type,
      quality,
    );
  });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function ImageSizeTool({ strings: t, sampleUrl }: { strings: UiStrings; sampleUrl: string }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [fileLabel, setFileLabel] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState(0);
  const [progress, setProgress] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [dragging, setDragging] = useState(false);
  const objectUrl = useRef<string | null>(null);

  function acceptFile(chosen: File | undefined | null) {
    if (!chosen) return;
    if (!chosen.type.startsWith("image/")) {
      setPhase("error");
      setError(t.errorNotImage);
      return;
    }
    if (chosen.size > MAX_FILE) {
      setPhase("error");
      setError(formatMessage(t.errorTooLarge, { limit: "50 MB" }));
      return;
    }
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    setOutcome(null);
    setError(null);
    setFile(chosen);
    setFileLabel(chosen.name);
    setPhase("ready");
  }

  async function loadSample() {
    try {
      const response = await fetch(sampleUrl);
      const blob = await response.blob();
      acceptFile(new File([blob], "portrait-input.jpg", { type: blob.type || "image/jpeg" }));
    } catch {
      setPhase("error");
      setError(t.errorFailed);
    }
  }

  async function run() {
    if (!file) {
      fileInput.current?.focus();
      setError(t.startNotReady);
      return;
    }
    const unitField = document.getElementById("unit") as HTMLSelectElement | null;
    const unitMult = unitField?.value === "MB" ? MB : KB;
    const minimum = parseNumber((document.getElementById("minimum") as HTMLInputElement | null)?.value ?? null);
    const target = parseNumber((document.getElementById("target") as HTMLInputElement | null)?.value ?? null);
    const maximum = parseNumber((document.getElementById("maximum") as HTMLInputElement | null)?.value ?? null);
    const width = parseNumber((document.getElementById("width") as HTMLInputElement | null)?.value ?? null);
    const height = parseNumber((document.getElementById("height") as HTMLInputElement | null)?.value ?? null);
    if (minimum !== null && maximum !== null && maximum < minimum) {
      setPhase("error");
      setError(t.errorMinMax);
      return;
    }
    const formatField = document.getElementById("format") as HTMLSelectElement | null;
    const format = formatField?.value || "original";
    const type = format === "original" ? file.type || "image/jpeg" : `image/${format}`;
    const formatLabel = format === "original" ? (EXTENSIONS[file.type] ? file.type.split("/")[1].toUpperCase() : "JPEG") : format.toUpperCase();

    setPhase("working");
    setError(null);
    setOutcome(null);
    setStage(0);
    setProgress(8);
    try {
      await wait(140);
      setStage(1);
      setProgress(30);
      const bitmap = await createImageBitmap(file);
      await wait(140);
      setStage(2);
      setProgress(55);

      // Base dimensions: explicit width or height wins, otherwise the original.
      let w = width ?? (height ? Math.round((height * bitmap.width) / bitmap.height) : bitmap.width);
      let h = height ?? (width ? Math.round((width * bitmap.height) / bitmap.width) : bitmap.height);
      w = Math.min(MAX_DIM, Math.max(1, w));
      h = Math.min(MAX_DIM, Math.max(1, h));

      const minBytes = minimum !== null ? minimum * unitMult : null;
      const targetBytes = target !== null ? target * unitMult : null;
      const maxBytes = maximum !== null ? maximum * unitMult : null;
      const qualityCapable = type !== "image/png";

      let blob = await encode(bitmap, w, h, type, qualityCapable ? 0.92 : undefined);

      // Reach the target (or minimum when no target is set): grow until the file is big enough.
      const floorBytes = targetBytes ?? minBytes;
      if (floorBytes !== null && blob.size < floorBytes) {
        if (qualityCapable) {
          // Spend the whole quality range first, then grow the pixel grid.
          for (let round = 0; round < 3 && blob.size < floorBytes && w < MAX_DIM; round += 1) {
            let lo = 0.05;
            let hi = 0.95;
            for (let i = 0; i < 8; i += 1) {
              const mid = (lo + hi) / 2;
              const probe = await encode(bitmap, w, h, type, mid);
              if (probe.size <= floorBytes) lo = mid;
              else hi = mid;
            }
            blob = await encode(bitmap, w, h, type, lo);
            if (blob.size < floorBytes) {
              const factor = Math.min(2, Math.sqrt(floorBytes / blob.size) + 0.1);
              w = Math.min(MAX_DIM, Math.round(w * factor));
              h = Math.min(MAX_DIM, Math.round(h * factor));
              blob = await encode(bitmap, w, h, type, 0.92);
            }
          }
        } else {
          let attempts = 0;
          while (blob.size < floorBytes && w < MAX_DIM && attempts < 24) {
            const factor = Math.min(1.6, Math.sqrt(floorBytes / blob.size) + 0.08);
            w = Math.min(MAX_DIM, Math.round(w * factor));
            h = Math.min(MAX_DIM, Math.round(h * factor));
            blob = await encode(bitmap, w, h, type);
            attempts += 1;
          }
        }
      }

      // Respect the maximum: shrink quality first, then the pixel grid.
      if (maxBytes !== null && blob.size > maxBytes) {
        if (qualityCapable) {
          let lo = 0.05;
          let hi = 0.95;
          for (let i = 0; i < 8; i += 1) {
            const mid = (lo + hi) / 2;
            const probe = await encode(bitmap, w, h, type, mid);
            if (probe.size <= maxBytes) lo = mid;
            else hi = mid;
          }
          blob = await encode(bitmap, w, h, type, lo);
        }
        let attempts = 0;
        while (blob.size > maxBytes && w > 16 && attempts < 16) {
          const factor = Math.max(0.55, Math.sqrt(maxBytes / blob.size) - 0.05);
          w = Math.max(16, Math.round(w * factor));
          h = Math.max(16, Math.round(h * factor));
          blob = await encode(bitmap, w, h, type, qualityCapable ? 0.85 : undefined);
          attempts += 1;
        }
      }

      await wait(120);
      setStage(3);
      setProgress(88);
      await wait(120);

      const requirements: Requirement[] = [];
      if (minimum !== null) {
        requirements.push({
          label: t.fieldMinimum,
          asked: `${minimum} ${unitField?.value === "MB" ? t.unitMb : t.unitKb}`,
          actual: formatBytes(blob.size),
          pass: blob.size >= minimum * unitMult,
        });
      }
      if (target !== null) {
        requirements.push({
          label: t.fieldTarget,
          asked: `${target} ${unitField?.value === "MB" ? t.unitMb : t.unitKb}`,
          actual: formatBytes(blob.size),
          pass: blob.size >= target * unitMult,
        });
      }
      if (maximum !== null) {
        requirements.push({
          label: t.fieldMaximum,
          asked: `${maximum} ${unitField?.value === "MB" ? t.unitMb : t.unitKb}`,
          actual: formatBytes(blob.size),
          pass: blob.size <= maximum * unitMult,
        });
      }
      if (width !== null) {
        requirements.push({ label: t.fieldWidth, asked: `${width} ${t.fieldPixels}`, actual: `${w} ${t.fieldPixels}`, pass: w >= width });
      }
      if (height !== null) {
        requirements.push({ label: t.fieldHeight, asked: `${height} ${t.fieldPixels}`, actual: `${h} ${t.fieldPixels}`, pass: h >= height });
      }
      requirements.push({
        label: t.resultFormat,
        asked: formatLabel,
        actual: formatLabel,
        pass: true,
      });

      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      const url = URL.createObjectURL(blob);
      objectUrl.current = url;
      const base = file.name.replace(/\.[^.]+$/, "") || "image";
      setProgress(100);
      setOutcome({
        requirements,
        sizeBytes: blob.size,
        width: w,
        height: h,
        formatLabel,
        url,
        filename: `${base}-sized.${EXTENSIONS[type] ?? "jpg"}`,
      });
      setPhase("result");
    } catch {
      setPhase("error");
      setError(t.errorFailed);
    }
  }

  const ready = phase === "ready" || phase === "result";
  const working = phase === "working";
  const stages = [t.progressReading, t.progressScaling, t.progressEncoding, t.progressVerifying];
  const overall = outcome ? outcome.requirements.every((r) => r.pass) : false;

  return (
    <section id="tool" className="tool" data-capability="verified-image-export" data-operation="encode-resize" data-state={phase} aria-labelledby="tool-heading">
      <h2 id="tool-heading" className="tool-title">{t.resultTitle === "" ? "Image size tool" : "Reach any upload limit"}</h2>
      <p className="tool-lede">{t.toolChooseImageHint}</p>
      <div className="tool-panel">
        <div className={`tool-drop${dragging ? " is-dragging" : ""}${file ? " has-file" : ""}`}>
          <input
            ref={fileInput}
            id="file"
            data-tool-input="source"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="visually-hidden-input"
            onChange={(event) => acceptFile(event.target.files?.[0])}
          />
          <label htmlFor="file" className="tool-drop-label" onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(e) => { e.preventDefault(); setDragging(false); acceptFile(e.dataTransfer.files?.[0]); }}>
            <span className="tool-drop-text">{file ? `${t.toolFileSelected}: ${fileLabel}` : t.toolDropHere}</span>
            <span className="tool-drop-button">{file ? t.toolReplaceImage : t.toolChooseImage}</span>
          </label>
        </div>

        <div className="tool-fields">
          <div className="tool-field-group">
            <span className="tool-field-caption">{t.fieldUnit}</span>
            <div className="tool-field-row">
              <label htmlFor="minimum" className="tool-field-label">{t.fieldMinimum}</label>
              <input id="minimum" data-tool-input="minimum" type="number" min="0" step="1" inputMode="decimal" placeholder="—" />
              <label htmlFor="target" className="tool-field-label">{t.fieldTarget}</label>
              <input id="target" data-tool-input="target" type="number" min="0" step="1" inputMode="decimal" placeholder="—" />
              <label htmlFor="maximum" className="tool-field-label">{t.fieldMaximum}</label>
              <input id="maximum" data-tool-input="maximum" type="number" min="0" step="1" inputMode="decimal" placeholder="—" />
              <select id="unit" data-tool-input="unit" aria-label={t.fieldUnit} defaultValue="KB">
                <option value="KB">{t.unitKb}</option>
                <option value="MB">{t.unitMb}</option>
              </select>
            </div>
          </div>
          <div className="tool-field-group">
            <span className="tool-field-caption">{t.resultDimensions}</span>
            <div className="tool-field-row">
              <label htmlFor="width" className="tool-field-label">{t.fieldWidth}</label>
              <input id="width" data-tool-input="width" type="number" min="0" step="1" inputMode="numeric" placeholder="—" />
              <label htmlFor="height" className="tool-field-label">{t.fieldHeight}</label>
              <input id="height" data-tool-input="height" type="number" min="0" step="1" inputMode="numeric" placeholder="—" />
              <label htmlFor="format" className="tool-field-label">{t.fieldFormat}</label>
              <select id="format" data-tool-input="format" defaultValue="original">
                <option value="original">{t.formatOriginal}</option>
                <option value="png">{t.formatPng}</option>
                <option value="jpeg">{t.formatJpeg}</option>
                <option value="webp">{t.formatWebp}</option>
              </select>
            </div>
          </div>
          <p className="tool-hint">{t.fieldOptional}</p>
        </div>

        <button
          type="button"
          className={`tool-start${ready ? " is-ready" : ""}`}
          data-tool-primary=""
          aria-disabled={file ? undefined : "true"}
          onClick={run}
        >
          {working ? t.startWorking : file ? t.startReady : t.startNotReady}
        </button>

        <p className="tool-skip">
          {t.toolSampleImage.replace("Try a sample image", "")}
          <button type="button" className="tool-quiet-link" onClick={loadSample}>{t.toolSampleImage}</button>
        </p>

        {error ? (
          <p className="tool-error" role="alert" data-tool-error="">{error}</p>
        ) : null}

        {working ? (
          <div className="tool-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <div className="tool-progress-bar">
              <div className="tool-progress-fill" style={{ width: `${progress}%` }} />
            </div>
            <p className="tool-progress-label">{stages[stage]}</p>
          </div>
        ) : null}

        {phase === "result" && outcome ? (
          <div className="tool-result" data-tool-output="">
            <div className="tool-result-head">
              <h3>{t.resultTitle}</h3>
              <span className={`tool-result-verdict${overall ? " is-pass" : ""}`}>
                {overall ? t.resultPass : t.resultMiss}
              </span>
            </div>
            <table className="tool-receipt">
              <tbody>
                <tr>
                  <th scope="row">{t.resultActualSize}</th>
                  <td>{formatBytes(outcome.sizeBytes)}</td>
                </tr>
                <tr>
                  <th scope="row">{t.resultDimensions}</th>
                  <td>{`${outcome.width} × ${outcome.height} ${t.fieldPixels}`}</td>
                </tr>
                {outcome.requirements.map((req) => (
                  <tr key={req.label}>
                    <th scope="row">{req.label}</th>
                    <td>
                      {req.actual}
                      <span className={`tool-receipt-mark${req.pass ? " is-pass" : ""}`}>{req.pass ? t.resultPass : t.resultMiss}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="tool-result-actions">
              <a className="tool-download" href={outcome.url} download={outcome.filename}>{t.resultDownload}</a>
              <button
                type="button"
                className="tool-quiet-link"
                onClick={() => {
                  if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
                  objectUrl.current = null;
                  setOutcome(null);
                  setFile(null);
                  setFileLabel(null);
                  setPhase("idle");
                  if (fileInput.current) fileInput.current.value = "";
                }}
              >
                {t.resultReset}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
