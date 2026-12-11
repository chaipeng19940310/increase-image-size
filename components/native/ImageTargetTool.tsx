"use client";

// The tool: one image in, a measured docket out. Everything happens in the
// visitor's browser, so the file never leaves the device.

import { useCallback, useRef, useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";
import { fill } from "@/lib/ui-strings";
import { LimitCard } from "@/components/Paywall";
import { ENTRY_OFFER, ENTRY_PLAN, PLANS } from "@/lib/plans";
import {
  FORMAT_EXT,
  FORMAT_LABEL,
  FORMAT_MIME,
  byteLabel,
  padToTarget,
  readDimensions,
  shortSize,
  sizeLabel,
  sniffFormat,
  targetBytesFor,
  type Dimensions,
  type ImageFormat,
} from "@/lib/image-target";

const FREE_MAX_BYTES = 25 * 1024 * 1024;

type Verdict = {
  name: string;
  format: ImageFormat;
  beforeBytes: number;
  afterBytes: number;
  exact: boolean;
  beforeDims: Dimensions | null;
  afterDims: Dimensions;
  targetBytes: number;
  scaled: boolean;
  url: string;
  downloadName: string;
};

type ErrorSlot = { where: "file" | "target" | "pixels" | "generic"; text: string };

export type ImageTargetToolProps = {
  ui: UiStrings;
  /** Where this instance sits, so two instances on one page never share ids. */
  idPrefix?: string;
};

const PRESETS: Array<{ value: string; unit: "KB" | "MB"; key: "preset50" | "preset100" | "preset200" | "preset1mb" }> = [
  { value: "50", unit: "KB", key: "preset50" },
  { value: "100", unit: "KB", key: "preset100" },
  { value: "200", unit: "KB", key: "preset200" },
  { value: "1", unit: "MB", key: "preset1mb" },
];

export function ImageTargetTool({ ui, idPrefix = "tool" }: ImageTargetToolProps) {
  const ids = {
    source: "source",
    target: `${idPrefix}-target`,
    unit: `${idPrefix}-unit`,
    width: `${idPrefix}-width`,
    height: `${idPrefix}-height`,
    run: `${idPrefix}-run`,
  };
  const fileInput = useRef<HTMLInputElement>(null);
  const docketRef = useRef<HTMLDivElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [drafts, setDrafts] = useState(false);
  const [target, setTarget] = useState("50");
  const [unit, setUnit] = useState<"KB" | "MB">("KB");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [state, setState] = useState<"idle" | "working" | "done">("idle");
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");
  const [error, setError] = useState<ErrorSlot | null>(null);
  const [result, setResult] = useState<Verdict | null>(null);

  const file = files[0] ?? null;
  const numeric = Number(target.replace(",", "."));
  const targetReady = Number.isFinite(numeric) && numeric > 0;
  const targetWords = targetReady ? `${target} ${unit}` : unit;

  const takeFiles = useCallback(
    (picked: FileList | null) => {
      const list = picked ? Array.from(picked) : [];
      if (!list.length) return;
      setResult(null);
      setState("idle");
      const oversize = list.find((f) => f.size > FREE_MAX_BYTES);
      if (oversize) {
        setError({ where: "file", text: ui.errTooLarge });
        setFiles([]);
        return;
      }
      if (list.length > 1) {
        setError({ where: "file", text: ui.errBatch });
      } else {
        setError(null);
      }
      setFiles(list.slice(0, 1));
    },
    [ui],
  );

  const onDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDrafts(false);
      takeFiles(event.dataTransfer?.files ?? null);
    },
    [takeFiles],
  );

  const [exampleState, setExampleState] = useState<"idle" | "loading" | "ready">("idle");
  const loadExample = useCallback(async () => {
    setExampleState("loading");
    try {
      const response = await fetch("/images/example/monet-water-lily-pond.jpg");
      if (!response.ok) throw new Error("example");
      const bytes = await response.arrayBuffer();
      const picked = new File([bytes], "monet-water-lily-pond.jpg", { type: "image/jpeg" });
      const transfer = new DataTransfer();
      transfer.items.add(picked);
      takeFiles(transfer.files);
      setExampleState("ready");
    } catch {
      setExampleState("idle");
      setError({ where: "file", text: ui.exampleFailed });
    }
  }, [takeFiles, ui]);

  const reset = useCallback(() => {
    setResult((old) => {
      if (old) URL.revokeObjectURL(old.url);
      return null;
    });
    setFiles([]);
    setError(null);
    setState("idle");
    setProgress(0);
    if (fileInput.current) fileInput.current.value = "";
  }, []);

  const run = useCallback(async () => {
    if (!file) {
      setError({ where: "file", text: ui.errNoFiles });
      fileInput.current?.focus();
      return;
    }
    if (!targetReady) {
      setError({ where: "target", text: ui.errTarget });
      return;
    }
    const wantsPixels = width.trim() !== "" || height.trim() !== "";
    const w = Math.round(Number(width));
    const h = Math.round(Number(height));
    if (wantsPixels && !((w >= 1 && Number.isFinite(w)) || (h >= 1 && Number.isFinite(h)))) {
      setError({ where: "pixels", text: ui.errPixels });
      return;
    }
    setError(null);
    setState("working");
    setProgress(8);
    setStage(ui.docketWorking.replace("{target}", targetWords).replace("…", ""));
    try {
      const buffer = new Uint8Array(await file.arrayBuffer());
      const format = sniffFormat(buffer);
      if (!format) {
        setState("idle");
        setProgress(0);
        setError({ where: "file", text: ui.errNotImage });
        return;
      }
      const beforeDims = readDimensions(buffer);
      setProgress(34);
      let outBytes = buffer;
      let afterDims: Dimensions | null = beforeDims;
      let scaled = false;
      if (wantsPixels && beforeDims) {
        const bitmap = await createImageBitmap(file);
        const ratio = beforeDims.width / beforeDims.height;
        const outW = w >= 1 && Number.isFinite(w) ? w : Math.max(1, Math.round(h * ratio));
        const outH = h >= 1 && Number.isFinite(h) ? h : Math.max(1, Math.round(outW / ratio));
        const canvas = document.createElement("canvas");
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("no-canvas");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(bitmap, 0, 0, outW, outH);
        if (bitmap.close) bitmap.close();
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, FORMAT_MIME[format], 0.94),
        );
        if (!blob || blob.type !== FORMAT_MIME[format]) {
          setState("idle");
          setProgress(0);
          setError({ where: "pixels", text: ui.errEncode });
          return;
        }
        outBytes = new Uint8Array(await blob.arrayBuffer());
        afterDims = { width: outW, height: outH };
        scaled = outW !== beforeDims.width || outH !== beforeDims.height;
      }
      setProgress(66);
      const targetBytes = targetBytesFor(numeric, unit);
      const padded = padToTarget(outBytes, format, targetBytes);
      setProgress(100);
      const blob = new Blob([new Uint8Array(padded.bytes).buffer], { type: FORMAT_MIME[format] });
      const url = URL.createObjectURL(blob);
      const base = file.name.replace(/\.[^.]+$/, "") || "image";
      const downloadName = `${base}-${Math.round(padded.actual / 1024)}kb.${FORMAT_EXT[format]}`;
      setResult((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return {
          name: file.name,
          format,
          beforeBytes: buffer.length,
          afterBytes: padded.actual,
          exact: padded.exact,
          beforeDims,
          afterDims: afterDims ?? { width: 0, height: 0 },
          targetBytes,
          scaled,
          url,
          downloadName,
        };
      });
      setState("done");
      setStage("");
      window.requestAnimationFrame(() => {
        const node = docketRef.current;
        if (!node) return;
        if (node.getBoundingClientRect().bottom > window.innerHeight) {
          node.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }
      });
    } catch {
      setState("idle");
      setProgress(0);
      setError({ where: "generic", text: ui.errRead });
    }
  }, [file, height, numeric, targetReady, targetWords, ui, unit, width]);

  const busy = state === "working";
  const primaryLabel = busy
    ? ui.runWorking
    : !file
      ? ui.runMissingFile
      : !targetReady
        ? ui.runMissingTarget
        : state === "done"
          ? ui.runAgain
          : fill(ui.runReady, { target: targetWords });
  const notReady = busy || !file || !targetReady;
  const met = result ? result.afterBytes >= result.targetBytes : false;
  const alreadyOver = result ? result.beforeBytes >= result.targetBytes : false;

  return (
    <div
      data-capability="increase-to-target"
      data-operation="increase-to-target"
      className="iis-tool"
      data-state={busy ? "working" : error ? "error" : result ? "done" : "idle"}
    >
      <div
        className="iis-drop"
        data-state={drafts ? "over" : "idle"}
        onDragOver={(event) => {
          event.preventDefault();
          setDrafts(true);
        }}
        onDragLeave={() => setDrafts(false)}
        onDrop={onDrop}
      >
        <p className="iis-drop-title">{ui.dropTitle}</p>
        <p className="iis-drop-hint">{ui.dropHint}</p>
        <input
          ref={fileInput}
          id={ids.source}
          name="source"
          data-tool-input="source"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(event) => takeFiles(event.target.files)}
          aria-label={ui.chooseFile} style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
        />
        <button
          type="button"
          className="iis-action"
          onClick={() => fileInput.current?.click()}
        >
          {files.length ? ui.addAnother : ui.chooseFile}
        </button>
        {file ? (
          <div className="iis-file-picked">
            <span className="iis-file-name">{file.name}</span>
            <span className="iis-file-meta">{shortSize(file.size)}</span>
            <button type="button" className="iis-ghost" onClick={reset}>
              {ui.removeFile}
            </button>
          </div>
        ) : (
          <p className="iis-note">{ui.noFile}</p>
        )}
      </div>
      <div className="iis-example-row">
        <button
          type="button"
          className="iis-example"
          data-shipsite-example=""
          aria-busy={exampleState === "loading" ? "true" : undefined}
          onClick={() => void loadExample()}
        >
          {exampleState === "loading" ? ui.exampleLoading : ui.exampleTry}
        </button>
        {exampleState === "ready" ? (
          <p className="iis-example-credit" data-shipsite-example-credit="">
            {ui.exampleCredit}{" "}
            <a
              href="https://commons.wikimedia.org/wiki/File:Claude_Monet,_The_Water-Lily_Pond_(National_Gallery,_London).jpg"
              target="_blank"
              rel="noreferrer"
            >
              Wikimedia Commons
            </a>
          </p>
        ) : null}
      </div>
      {error && error.where === "file" ? (
        error.text === ui.errBatch ? (
          <LimitCard
            offer={ENTRY_OFFER}
            title={ui.limitTitle}
            limit={{ free: PLANS[0].limits.imagesPerBatch, paid: ENTRY_PLAN.limits.imagesPerBatch, unit: ui.limitUnitMany }}
            freeLabel={ui.planFreeLabel}
            paidLabel={ui.planProLabel}
            workaround={ui.limitWorkaround}
            formatValue={(value) => `${value} ${value === 1 ? ui.limitUnitOne : ui.limitUnitMany}`}
          />
        ) : (
          <p className="iis-error" role="alert">
            {error.text}
          </p>
        )
      ) : null}

      <div className="iis-fields">
        <div className="iis-field">
          <label className="iis-field-label" htmlFor={ids.target}>
            {ui.targetLabel}
          </label>
          <div className="iis-field-control iis-field-pair">
            <input
              id={ids.target}
              name="target"
              data-tool-input="target"
              className="iis-input"
              type="number"
              inputMode="decimal"
              min={1}
              step={1}
              value={target}
              onChange={(event) => {
                setTarget(event.target.value);
                setError(null);
              }}
            />
            <select
              id={ids.unit}
              name="unit"
              data-tool-input="unit"
              className="iis-input iis-select"
              aria-label={ui.unitLabel}
              value={unit}
              onChange={(event) => setUnit(event.target.value === "MB" ? "MB" : "KB")}
            >
              <option value="KB">{ui.unitKB}</option>
              <option value="MB">{ui.unitMB}</option>
            </select>
          </div>
          <p className="iis-hint">{ui.targetHint}</p>
          {error && error.where === "target" ? (
            <p className="iis-error" role="alert">
              {error.text}
            </p>
          ) : null}
        </div>
      </div>

      <div className="iis-presets" role="group" aria-label={ui.presetsLabel}>
        <span className="iis-preset-label">{ui.presetsLabel}</span>
        {PRESETS.map((preset) => (
          <button
            key={preset.key}
            type="button"
            className="iis-preset"
            aria-pressed={target === preset.value && unit === preset.unit}
            onClick={() => {
              setTarget(preset.value);
              setUnit(preset.unit);
              setError(null);
            }}
          >
            {ui[preset.key]}
          </button>
        ))}
      </div>

      <details className="iis-pixels">
        <summary className="iis-pixels-head">{ui.pixelLegend}</summary>
        <div className="iis-fields">
          <div className="iis-field">
            <label className="iis-field-label" htmlFor={ids.width}>
              {ui.widthLabel}
            </label>
            <div className="iis-field-control">
              <input
                id={ids.width}
                name="width"
                data-tool-input="width"
                className="iis-input"
                type="number"
                inputMode="numeric"
                min={1}
                value={width}
                onChange={(event) => setWidth(event.target.value)}
              />
            </div>
          </div>
          <div className="iis-field">
            <label className="iis-field-label" htmlFor={ids.height}>
              {ui.heightLabel}
            </label>
            <div className="iis-field-control">
              <input
                id={ids.height}
                name="height"
                data-tool-input="height"
                className="iis-input"
                type="number"
                inputMode="numeric"
                min={1}
                value={height}
                onChange={(event) => setHeight(event.target.value)}
              />
            </div>
          </div>
        </div>
        <p className="iis-pixels-note">{ui.pixelNote}</p>
        {error && error.where === "pixels" ? (
          <p className="iis-error" role="alert">
            {error.text}
          </p>
        ) : null}
      </details>

      <button
        type="button"
        id={ids.run}
        data-primary=""
        data-tool-primary=""
        data-tool-action="primary"
        data-jtbd-action="run"
        className="iis-primary"
        aria-disabled={notReady ? "true" : "false"}
        data-state={busy ? "working" : notReady ? "not-ready" : "ready"}
        onClick={run}
      >
        {primaryLabel}
      </button>

      {busy ? (
        <div
          className="iis-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-label={ui.runWorking}
        >
          <div className="iis-progress-bar" style={{ width: `${Math.max(progress, 8)}%` }} />
          <p className="iis-progress-line">{stage || ui.runWorking}</p>
        </div>
      ) : null}

      {error && error.where === "generic" ? (
        <p className="iis-error" role="alert">
          {error.text}
        </p>
      ) : null}

      {result && state === "done" && !busy ? (
        <div className="iis-docket" data-tool-output data-state="done" ref={docketRef} aria-live="polite">
          <div className="iis-docket-top">
            <span className="iis-docket-label">{ui.docketLabel}</span>
            <span className="iis-docket-format">{FORMAT_LABEL[result.format]}</span>
          </div>
          <dl className="iis-docket-rows">
            <div className="iis-docket-row">
              <dt>{ui.rowTarget}</dt>
              <dd>
                {sizeLabel(result.targetBytes)}
                <span className="iis-docket-note">{byteLabel(result.targetBytes)} bytes</span>
              </dd>
            </div>
            <div className="iis-docket-row">
              <dt>{ui.rowBefore}</dt>
              <dd>
                {sizeLabel(result.beforeBytes)}
                <span className="iis-docket-note">{byteLabel(result.beforeBytes)} bytes</span>
              </dd>
            </div>
            <div className="iis-docket-row iis-docket-row-total">
              <dt>{ui.rowAfter}</dt>
              <dd>
                {sizeLabel(result.afterBytes)}
                <span className="iis-docket-note">{byteLabel(result.afterBytes)} bytes</span>
              </dd>
            </div>
            <div className="iis-docket-row">
              <dt>{ui.rowPixels}</dt>
              <dd>
                {result.afterDims.width} × {result.afterDims.height}
              </dd>
            </div>
            <div className="iis-docket-row">
              <dt>{ui.rowFormat}</dt>
              <dd>{FORMAT_LABEL[result.format]}</dd>
            </div>
          </dl>
          <p className="iis-stamp" data-verdict={alreadyOver ? "already" : met ? "met" : "missed"}>
            {alreadyOver ? ui.verdictAlready : met ? ui.verdictMet : ui.verdictShort}
          </p>
          {alreadyOver ? <p className="iis-docket-note">{ui.verdictAlreadyNote}</p> : null}
          {result.scaled ? <p className="iis-docket-note">{ui.pixelsWarning}</p> : null}
          <div className="iis-docket-foot">
            <a className="iis-download" href={result.url} download={result.downloadName}>
              {ui.download}
            </a>
            <button type="button" className="iis-ghost" onClick={reset}>
              {ui.startAgain}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default ImageTargetTool;
