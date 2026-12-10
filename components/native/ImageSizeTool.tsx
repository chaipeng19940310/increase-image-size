"use client";

// The home tool: read one image in the browser, re-encode it so its file size
// lands between the visitor's minimum and maximum, and hand back a
// verification report plus the download. Everything runs on the visitor's
// device; no upload, no server.

import { useCallback, useEffect, useRef, useState } from "react";
import { OfferCard } from "@/components/Paywall";
import { reportFirstPaidUse, track } from "@/components/FunnelReporter";
import type { SizeToolStrings } from "@/lib/ui-strings";

const KB = 1024;
const MB = 1_000_000;
const MAX_INPUT_BYTES = 30 * MB;

type Offer = {
  id: string;
  tierId: string;
  button: string;
  terms: string;
  href: string;
};

const PRO_OFFER: Offer = {
  id: "pro-monthly",
  tierId: "pro",
  button: "",
  terms: "",
  href: "/api/pay/checkout?plan=pro",
};

type Row = { label: string; value: string; status?: "pass" | "warn" | "info" };
type Outcome =
  | { kind: "idle" }
  | { kind: "working"; stage?: string }
  | { kind: "error"; message: string }
  | { kind: "done"; rows: Row[]; quality: number | null; url: string; name: string; bytes: number; mime: string };

function fmtBytes(bytes: number, unit: "KB" | "MB"): string {
  const value = unit === "KB" ? bytes / KB : bytes / MB;
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(digits)} ${unit}`;
}

function fmtPx(w: number, h: number): string {
  return `${w} × ${h}`;
}

function encode(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("encode-failed"))),
      mime,
      quality,
    );
  });
}

export function ImageSizeTool({ strings, offer }: { strings: SizeToolStrings; offer?: Offer }) {
  const pro = offer ?? { ...PRO_OFFER, button: strings.offerButton, terms: strings.offerTerms };
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>({ kind: "idle" });
  const [minimum, setMinimum] = useState("");
  // first_paid_use: a paid plan's first completed result in this page load
  // (measurement contract). The helper deduplicates in memory; a free
  // account's run sends nothing.
  useEffect(() => {
    if (outcome.kind === "done") void reportFirstPaidUse();
  }, [outcome.kind]);
  const [target, setTarget] = useState("");
  const [maximum, setMaximum] = useState("");
  const [unit, setUnit] = useState<"KB" | "MB">("KB");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [format, setFormat] = useState("original");
  const inputRef = useRef<HTMLInputElement>(null);

  const ready = Boolean(file);
  const numericMin = minimum.trim() === "" ? 0 : Number(minimum);
  const numericTarget = target.trim() === "" ? 0 : Number(target);
  const numericMax = maximum.trim() === "" ? 0 : Number(maximum);
  const valuesValid =
    Number.isFinite(numericMin) &&
    Number.isFinite(numericTarget) &&
    Number.isFinite(numericMax) &&
    numericMin >= 0 &&
    (numericMin === 0 || numericTarget === 0 || numericTarget >= numericMin) &&
    (numericTarget === 0 || numericMax === 0 || numericMax >= numericTarget) &&
    (numericMin === 0 || numericMax === 0 || numericMax >= numericMin);

  const pick = useCallback((next: File | null | undefined) => {
    setFile(next && next.size <= MAX_INPUT_BYTES ? next : null);
    setOutcome({ kind: "idle" });
  }, []);

  async function run() {
    if (!file) {
      setOutcome({ kind: "error", message: strings.errNoFile });
      return;
    }
    if (!valuesValid) {
      setOutcome({ kind: "error", message: strings.errRange });
      return;
    }
    setOutcome({ kind: "working" });
    track("task_start", { tool: "image-size" });
    const scale = unit === "KB" ? KB : MB;
    const minBytes = numericMin > 0 ? numericMin * scale : 0;
    const aimBytes = numericTarget > 0 ? numericTarget * scale : minBytes;
    const maxBytes = numericMax > 0 ? numericMax * scale : Infinity;
    try {
      // Pass-through: with no resize requested, no target and the original
      // file already inside [min, max], keep the original bytes untouched —
      // re-encoding a small image through the canvas could land outside.
      const inputMimeRaw = file.type || "image/jpeg";
      const passThroughMime = format === "original" && ["image/jpeg", "image/png", "image/webp"].includes(inputMimeRaw) ? inputMimeRaw : null;
      if (
        passThroughMime &&
        numericTarget <= 0 &&
        width.trim() === "" &&
        height.trim() === "" &&
        file.size >= minBytes &&
        file.size <= maxBytes
      ) {
        const mime2 = passThroughMime;
        const dims = await createImageBitmap(file);
        const dimsRow: Row = { label: strings.rowDimensions, value: fmtPx(dims.width, dims.height), status: "pass" };
        dims.close();
        const rows: Row[] = [
          { label: strings.rowFormat, value: mime2 === "image/jpeg" ? "JPEG" : mime2 === "image/png" ? "PNG" : "WebP", status: "info" },
          dimsRow,
          { label: strings.rowSize, value: `${fmtBytes(file.size, unit)} — ${strings.minLabel}: ${numericMin} ${unit}`, status: "pass" },
        ];
        setOutcome({
          kind: "done",
          rows,
          quality: null,
          url: URL.createObjectURL(file),
          name: file.name,
          bytes: file.size,
          mime: mime2,
        });
        track("task_complete", { tool: "image-size" });
        return;
      }

      const bitmap = await createImageBitmap(file);
      const targetWidth = width.trim() !== "" ? Math.max(1, Math.round(Number(width))) : bitmap.width;
      const targetHeight = height.trim() !== "" ? Math.max(1, Math.round(Number(height))) : bitmap.height;
      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no-2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
      bitmap.close();

      const inputMime = file.type || "image/jpeg";
      const mime = format === "original" && ["image/jpeg", "image/png", "image/webp"].includes(inputMime) ? inputMime : format === "original" ? "image/jpeg" : `image/${format}`;
      const qualitySteps = [0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1];

      let best: { blob: Blob; quality: number | null } | null = null;
      if (mime === "image/png") {
        const blob = await encode(canvas, mime);
        best = { blob, quality: null };
      } else if (maxBytes === Infinity && minBytes > 0) {
        // Only a minimum constrains the size: binary-search for the smallest
        // quality whose file still sits at or above it, so a large photo needs a
        // handful of encodes rather than the whole ladder.
        let lo = 0;
        let hi = qualitySteps.length - 1;
        let fit: { blob: Blob; quality: number } | null = null;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          const q = qualitySteps[mid];
          setOutcome({ kind: "working", stage: strings.encodingAt.replace("{quality}", String(Math.round(q * 100))) });
          const blob = await encode(canvas, mime, q);
          if (blob.size >= minBytes) {
            fit = { blob, quality: q };
            lo = mid + 1;
          } else {
            hi = mid - 1;
          }
        }
        if (fit) {
          best = fit;
        } else {
          const q = qualitySteps[qualitySteps.length - 1];
          best = { blob: await encode(canvas, mime, q), quality: q };
        }
      } else if (maxBytes === Infinity) {
        // Walk quality downward: first landing inside [min, ∞) wins; near
        // misses against the minimum fall back to the largest quality tried.
        for (const q of qualitySteps) {
          setOutcome({ kind: "working", stage: strings.encodingAt.replace("{quality}", String(Math.round(q * 100))) });
          const blob = await encode(canvas, mime, q);
          const size = blob.size;
          const inside = size >= minBytes && size <= maxBytes;
          if (inside) {
            best = { blob, quality: q };
            break;
          }
          best = { blob, quality: q };
          if (minBytes > 0 && size < minBytes) break;
        }
      } else {
        // A maximum (or target) constrains the size: binary-search the largest
        // quality whose file fits under it, so a large photo needs a handful of
        // encodes rather than the whole ladder.
        let lo = 0;
        let hi = qualitySteps.length - 1;
        let fit: { blob: Blob; quality: number } | null = null;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          const q = qualitySteps[mid];
          setOutcome({ kind: "working", stage: strings.encodingAt.replace("{quality}", String(Math.round(q * 100))) });
          const blob = await encode(canvas, mime, q);
          if (blob.size <= maxBytes) {
            fit = { blob, quality: q };
            // Sizes fall as quality falls: this quality fits, so try a higher one.
            hi = mid - 1;
          } else {
            lo = mid + 1;
          }
        }
        if (fit) {
          best = fit;
        } else {
          const q = qualitySteps[qualitySteps.length - 1];
          best = { blob: await encode(canvas, mime, q), quality: q };
        }
      }
      if (!best) throw new Error("encode-failed");

      const size = best.blob.size;
      if (minBytes > 0 && size < minBytes) {
        setOutcome({
          kind: "error",
          message: strings.errUnreachable.replace("{minimum}", fmtBytes(minBytes, unit)),
        });
        return;
      }

      const rows: Row[] = [
        { label: strings.rowFormat, value: mime === "image/jpeg" ? "JPEG" : mime === "image/png" ? "PNG" : "WebP", status: "info" },
        {
          label: strings.rowSize,
          value: `${fmtBytes(size, unit)} — ${strings.sizeExplain}`,
          status: size >= minBytes && size <= maxBytes ? "pass" : "warn",
        },
        { label: strings.rowDimensions, value: fmtPx(canvas.width, canvas.height), status: "pass" },
      ];
      if (best.quality !== null) {
        rows.push({ label: strings.rowQuality, value: `${Math.round(best.quality * 100)}%`, status: "info" });
      }
      const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
      const ext = mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "webp";
      const name = `${baseName}-${canvas.width}x${canvas.height}.${ext}`;
      setOutcome({
        kind: "done",
        rows,
        quality: best.quality,
        url: URL.createObjectURL(best.blob),
        name,
        bytes: size,
        mime,
      });
      track("task_complete", { tool: "image-size" });
    } catch {
      setOutcome({ kind: "error", message: strings.errRead });
    }
  }

  function reset() {
    setFile(null);
    setOutcome({ kind: "idle" });
    if (inputRef.current) inputRef.current.value = "";
  }

  const fileName = file ? `${file.name} · ${fmtBytes(file.size, file.size < 1024 * KB ? "KB" : "MB")}` : strings.noFile;

  return (
    <div className="tool" data-tool="verified-image-export" data-capability="verified-image-export" data-operation="tool-spec"
    data-state={outcome.kind === "done" ? "success" : outcome.kind === "error" ? "error" : outcome.kind === "working" ? "working" : "idle"}>
      <div className="tool__input">
        <div
          className={`dropzone${dragOver ? " dropzone--over" : ""}${file ? " dropzone--filled" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            pick(event.dataTransfer.files?.[0]);
          }}
        >
          <p className="dropzone__label">{strings.dropLabel}</p>
          <p className="dropzone__name" data-testid="picked-file">{fileName}</p>
          <div className="dropzone__actions">
            <button type="button" className="btn btn--secondary" onClick={() => inputRef.current?.click()}>
              {file ? strings.changeFile : strings.chooseFile}
            </button>
            {file ? (
              <button type="button" className="quiet-link" onClick={reset}>
                {strings.startOver}
              </button>
            ) : null}
          </div>
          <input
            ref={inputRef}
            id="source"
            data-tool-input="source"
            className="visually-hidden-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label={strings.chooseFile}
            onChange={(event) => pick(event.target.files?.[0])}
          />
        </div>
        <p className="tool__hint">{strings.dropHint}</p>

        <div className="size-fields">
          <div className="field">
            <label htmlFor="minimum">{strings.minLabel}</label>
            <input id="minimum" data-tool-input="minimum" type="number" min={0} inputMode="numeric" value={minimum} onChange={(event) => setMinimum(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="target">{strings.targetLabel}</label>
            <input id="target" data-tool-input="target" type="number" min={0} inputMode="numeric" value={target} onChange={(event) => setTarget(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="maximum">{strings.maxLabel}</label>
            <input id="maximum" data-tool-input="maximum" type="number" min={0} inputMode="numeric" value={maximum} onChange={(event) => setMaximum(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="unit">{strings.unitLabel}</label>
            <select id="unit" data-tool-input="unit" value={unit} onChange={(event) => setUnit(event.target.value === "MB" ? "MB" : "KB")}>
              <option value="KB">{strings.kb}</option>
              <option value="MB">{strings.mb}</option>
            </select>
          </div>
        </div>

        <div className="dim-fields">
          <div className="field">
            <label htmlFor="width">
              {strings.widthLabel} ({strings.px})
            </label>
            <input id="width" data-tool-input="width" type="number" min={1} inputMode="numeric" value={width} onChange={(event) => setWidth(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="height">
              {strings.heightLabel} ({strings.px})
            </label>
            <input id="height" data-tool-input="height" type="number" min={1} inputMode="numeric" value={height} onChange={(event) => setHeight(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="format">{strings.formatLabel}</label>
            <select id="format" data-tool-input="format" value={format} onChange={(event) => setFormat(event.target.value)}>
              <option value="original">{strings.keepOriginal}</option>
              <option value="jpeg">{strings.jpeg}</option>
              <option value="png">{strings.png}</option>
              <option value="webp">{strings.webp}</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          className="btn btn--primary tool__primary"
          data-tool-primary
          aria-disabled={!ready || !valuesValid ? "true" : undefined}
          data-state={outcome.kind === "working" ? "working" : ready && valuesValid ? "ready" : "not-ready"}
          onClick={() => {
            if (!ready) {
              setOutcome({ kind: "error", message: strings.errNoFile });
              return;
            }
            if (!valuesValid) {
              setOutcome({ kind: "error", message: strings.errRange });
              return;
            }
            void run();
          }}
        >
          {outcome.kind === "working" ? strings.workingLabel : ready ? (valuesValid ? strings.checkLabel : strings.errRange) : strings.notReadyNoFile}
        </button>
        <p className="tool__privacy">{strings.privacyLine}</p>
      </div>

      <div className="tool__output" data-tool-output aria-live="polite">
        {outcome.kind === "working" ? (
          <p className="tool__working" role="status">
            {outcome.stage ?? strings.workingLine}
          </p>
        ) : null}
        {outcome.kind === "error" ? (
          <div className="tool__error-wrap">
            <p className="tool__error" role="alert">
              {outcome.message}
            </p>
            <button type="button" className="btn btn--secondary tool__retry" onClick={() => void run()}>
              {strings.tryAgain}
            </button>
          </div>
        ) : null}
        {outcome.kind === "done" ? (
          <div className="result">
            <h3 className="result__heading">{strings.resultHeading}</h3>
            <table className="result-table">
              <tbody>
                {outcome.rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    <td>{row.value}</td>
                    <td>
                      {row.status === "pass" ? <span className="badge badge--pass">{strings.pass}</span> : null}
                      {row.status === "warn" ? <span className="badge badge--warn">!</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="result__actions">
              <a className="btn btn--primary" href={outcome.url} download={outcome.name} data-download="report-image" onClick={() => track("export", { tool: "image-size" })}>
                {strings.download}
              </a>
              <span className="result__meta">{outcome.name}</span>
            </div>
            <OfferCard
              moment="result"
              offer={pro}
              title={strings.offerTitle}
              bullets={strings.offerBullets}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
