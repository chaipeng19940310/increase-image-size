"use client";

// The pixel enlarger: read one image in the browser, resample it to a larger
// size (a scale factor or an exact width), and hand back the enlarged file
// with a before → after report. Everything runs on the visitor's device.

import { useCallback, useEffect, useRef, useState } from "react";
import { OfferCard } from "@/components/Paywall";
import { reportFirstPaidUse, track } from "@/components/FunnelReporter";
import type { EnlargerStrings } from "@/lib/ui-strings";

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
  | { kind: "working" }
  | { kind: "error"; message: string }
  | { kind: "done"; rows: Row[]; url: string; name: string; bytes: number; mime: string };

function fmtBytes(bytes: number): string {
  if (bytes < KB) return `${bytes} B`;
  if (bytes < MB) return `${(bytes / KB).toFixed(1)} KB`;
  return `${(bytes / MB).toFixed(2)} MB`;
}

function fmtPx(w: number, h: number): string {
  return `${w} × ${h}`;
}

export function PixelEnlarger({ strings, offer }: { strings: EnlargerStrings; offer?: Offer }) {
  const pro = offer ?? { ...PRO_OFFER, button: strings.offerButton, terms: strings.offerTerms };
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [scale, setScale] = useState("2");
  const [exactWidth, setExactWidth] = useState("");
  const [format, setFormat] = useState("jpeg");
  const [outcome, setOutcome] = useState<Outcome>({ kind: "idle" });
  // first_paid_use: a paid plan's first completed result in this page load
  // (measurement contract); deduplicated inside the helper, no-ops for free.
  useEffect(() => {
    if (outcome.kind === "done") void reportFirstPaidUse();
  }, [outcome.kind]);
  const inputRef = useRef<HTMLInputElement>(null);

  const ready = Boolean(file);
  const widthNumber = exactWidth.trim() === "" ? 0 : Number(exactWidth);
  const valuesValid = exactWidth.trim() === "" || (Number.isFinite(widthNumber) && widthNumber >= 16 && widthNumber <= 20000);

  function pick(next: File | null | undefined) {
    setFile(next && next.size <= MAX_INPUT_BYTES ? next : null);
    setOutcome({ kind: "idle" });
  }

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
    track("task_start", { tool: "pixel-enlarger" });
    try {
      const bitmap = await createImageBitmap(file);
      const inWidth = bitmap.width;
      const inHeight = bitmap.height;
      const factor = Number(scale) || 2;
      const outWidth = widthNumber > 0 ? Math.round(widthNumber) : inWidth * factor;
      const outHeight = widthNumber > 0 ? Math.round((widthNumber * inHeight) / inWidth) : inHeight * factor;
      const canvas = document.createElement("canvas");
      canvas.width = outWidth;
      canvas.height = outHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no-2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0, outWidth, outHeight);
      bitmap.close();

      const mime = format === "webp" ? "image/webp" : "image/jpeg";
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode-failed"))), mime, 0.9);
      });
      const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
      const name = `${baseName}-${outWidth}x${outHeight}.${format}`;
      const rows: Row[] = [
        { label: strings.rowBefore, value: fmtPx(inWidth, inHeight), status: "info" },
        { label: strings.rowAfter, value: fmtPx(outWidth, outHeight), status: "pass" },
        {
          label: strings.rowMethod,
          value: widthNumber > 0 ? strings.methodExact : `${strings.scaleLabel}: ${scale}× · ${strings.methodSmooth}`,
          status: "info",
        },
        { label: strings.rowSize, value: fmtBytes(blob.size), status: "info" },
      ];
      setOutcome({
        kind: "done",
        rows,
        url: URL.createObjectURL(blob),
        name,
        bytes: blob.size,
        mime,
      });
      track("task_complete", { tool: "pixel-enlarger" });
    } catch {
      setOutcome({ kind: "error", message: strings.errRead });
    }
  }

  function reset() {
    setFile(null);
    setOutcome({ kind: "idle" });
    if (inputRef.current) inputRef.current.value = "";
  }

  const fileName = file ? `${file.name} · ${fmtBytes(file.size)}` : strings.noFile;

  return (
    <div className="tool" data-tool="pixel-enlarger" data-capability="pixel-enlarger" data-operation="tool-spec"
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
            aria-label={strings.chooseFile}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => pick(event.target.files?.[0])}
          />
        </div>
        <p className="tool__hint">{strings.dropHint}</p>

        <div className="size-fields">
          <div className="field">
            <label htmlFor="scale">{strings.scaleLabel}</label>
            <select id="scale" data-tool-input="scale" value={scale} onChange={(event) => setScale(event.target.value)}>
              <option value="2">2×</option>
              <option value="3">3×</option>
              <option value="4">4×</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="width">
              {strings.widthLabel} ({strings.px})
            </label>
            <input
              id="width"
              data-tool-input="width"
              type="number"
              min={16}
              max={20000}
              inputMode="numeric"
              value={exactWidth}
              onChange={(event) => setExactWidth(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="format">{strings.formatLabel}</label>
            <select id="format" data-tool-input="format" value={format} onChange={(event) => setFormat(event.target.value)}>
              <option value="jpeg">JPEG</option>
              <option value="webp">WebP</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          className="btn btn--primary tool__primary"
          data-tool-primary
          data-state={outcome.kind === "working" ? "working" : "ready"}
          onClick={() => {
            if (!ready) {
              setOutcome({ kind: "error", message: strings.errNoFile });
              return;
            }
            void run();
          }}
        >
          {outcome.kind === "working" ? strings.workingLabel : ready ? strings.checkLabel : strings.notReadyNoFile}
        </button>
        <p className="tool__privacy">{strings.privacyLine}</p>
      </div>

      <div className="tool__output" data-tool-output aria-live="polite">
        {outcome.kind === "working" ? (
          <p className="tool__working" role="status">
            {strings.workingLine}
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
                    <td>{row.status === "pass" ? <span className="badge badge--pass">{strings.pass}</span> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="result__actions">
              <a className="btn btn--primary" href={outcome.url} download={outcome.name} data-download="enlarged-image" onClick={() => track("export", { tool: "pixel-enlarger" })}>
                {strings.download}
              </a>
              <span className="result__meta">{outcome.name}</span>
            </div>
            <OfferCard moment="result" offer={pro} title={strings.offerTitle} bullets={strings.offerBullets} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
