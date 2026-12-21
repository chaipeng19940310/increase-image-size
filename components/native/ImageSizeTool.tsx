"use client";

// The tool: read one image in the browser, raise it to the minimum file size
// and the minimum pixel width and height a form asks for, and hand back the
// finished file with its exact bytes, pixels and format, one verdict per
// target. Nothing is uploaded: every byte stays in this tab.

import { useCallback, useEffect, useRef, useState } from "react";
import { drawImageSize, encodeImageSize, type ImageSizeRender } from "@/lib/image-size-render";
import type { UiStrings } from "@/lib/ui-strings";
import { track } from "@/lib/shipsite-events";

type ToolState = "idle" | "ready" | "working" | "result";

type Verdict = { label: string; value: string; pass: boolean };

type Finished = {
  url: string;
  bytes: number;
  width: number;
  height: number;
  formatLabel: string;
  extension: string;
  fileName: string;
  rows: Verdict[];
  sizeText: string;
  targetText: string;
  share: number;
  minLabel: string;
};

const MAX_BYTES = 25 * 1024 * 1024;
const MAX_SIDE = 12000;
const MAX_AREA = 40_000_000;

function formatSize(bytes: number): string {
  const kb = bytes / 1024;
  if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB`;
  return `${Math.round(kb)} KB`;
}

function formatDims(width: number, height: number): string {
  return `${width} x ${height} px`;
}

function baseName(name: string): string {
  return (name || "image").replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9-_]+/g, "-").slice(0, 40) || "image";
}

const JOB_DEADLINE = 15000;

async function withDeadline<T>(task: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([task, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Image processing timed out")), JOB_DEADLINE);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

async function renderInWorker(file: File, options: ImageSizeRender, onPass: (pass: number) => void) {
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return null;
  const worker = new Worker("/image-size.worker.js");
  try {
    return await withDeadline(new Promise<{ blob: Blob; width: number; height: number } | null>((resolve, reject) => {
      worker.onmessage = ({ data }) => {
        if (data.kind === "progress") onPass(data.pass);
        else if (data.kind === "result") resolve(data);
        else if (data.kind === "unsupported") resolve(null);
        else reject(new Error("Image encoding failed"));
      };
      worker.onerror = worker.onmessageerror = () => reject(new Error("Image worker failed"));
      worker.postMessage({ file, options });
    }));
  } finally {
    worker.terminate();
  }
}

export default function ImageSizeTool({ strings: s }: { strings: UiStrings }) {
  const [state, setState] = useState<ToolState>("idle");
  const [fileInfo, setFileInfo] = useState<{ name: string; type: string; width: number; height: number; bytes: number } | null>(null);
  const [kbTarget, setKbTarget] = useState("");
  const [widthTarget, setWidthTarget] = useState("");
  const [heightTarget, setHeightTarget] = useState("");

  useEffect(() => {
    const link = document.querySelector('[data-example-settings="portrait"] a[href="#tool"]');
    function applySettings() {
      setKbTarget("50");
      setWidthTarget("800");
      setHeightTarget("600");
    }
    link?.addEventListener("click", applySettings);
    return () => link?.removeEventListener("click", applySettings);
  }, []);

  const [format, setFormat] = useState("same");
  const [dragOver, setDragOver] = useState(false);
  const [fileError, setFileError] = useState<{ title: string; hint: string } | null>(null);
  const [runError, setRunError] = useState<{ title: string; hint: string } | null>(null);
  const [stage, setStage] = useState(s.stageReading);
  const [progress, setProgress] = useState(0);
  const [finished, setFinished] = useState<Finished | null>(null);

  const imageRef = useRef<HTMLImageElement | null>(null);
  const sourceRef = useRef<File | null>(null);
  const revision = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const resultUrlRef = useRef<string | null>(null);

  // The recipe's state machine reads the root element's data-state.
  useEffect(() => {
    document.documentElement.dataset.state = state;
    return () => {
      delete document.documentElement.dataset.state;
    };
  }, [state]);

  useEffect(
    () => () => {
      revision.current++;
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    },
    [],
  );

  const resetResult = useCallback(() => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
    setFinished(null);
    setRunError(null);
    setProgress(0);
  }, []);

  const readFile = useCallback(
    async (file: File) => {
      const id = ++revision.current;
      resetResult();
      setFileInfo(null);
      imageRef.current = null;
      sourceRef.current = null;
      setState("idle");
      setFileError(null);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
        setFileError({ title: s.errNotImage, hint: s.errNotImageHint });
        return;
      }
      if (file.size > MAX_BYTES) {
        setFileError({ title: s.errTooLarge, hint: s.errTooLargeHint });
        return;
      }
      const url = URL.createObjectURL(file);
      objectUrlRef.current = url;
      const img = new Image();
      img.src = url;
      try {
        await withDeadline(img.decode());
        if (id !== revision.current) return;
        imageRef.current = img;
        sourceRef.current = file;
        setFileInfo({ name: file.name, type: file.type, width: img.naturalWidth, height: img.naturalHeight, bytes: file.size });
        setState("ready");
      } catch {
        if (id !== revision.current) return;
        URL.revokeObjectURL(url);
        objectUrlRef.current = null;
        setFileError({ title: s.errUnreadable, hint: s.errUnreadableHint });
      }
    },
    [resetResult, s],
  );

  const onInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    // The chosen file stays on the input (the file it holds is what the visitor
    // picked); the value is cleared when the picker is opened again, so picking
    // the same file a second time still fires a change.
    const file = event.target.files?.[0];
    if (file) readFile(file);
  };

  const openPicker = () => {
    const input = fileInputRef.current;
    if (!input) return;
    input.value = "";
    input.focus();
    input.click();
  };

  const useSample = async () => {
    const id = ++revision.current;
    try {
      const response = await fetch("/images/portrait-input.jpg", { cache: "force-cache", signal: AbortSignal.timeout(JOB_DEADLINE) });
      if (!response.ok) throw new Error("sample");
      const blob = await response.blob();
      if (id === revision.current) {
        setKbTarget("50");
        setWidthTarget("800");
        setHeightTarget("600");
        setFormat("same");
        await readFile(new File([blob], "sample-portrait.jpg", { type: "image/jpeg" }));
      }
    } catch {
      if (id !== revision.current) return;
      setFileError({ title: s.errUnreadable, hint: s.errUnreadableHint });
    }
  };

  const pickFormat = (sourceType: string): { mime: string; label: string; ext: string } => {
    const choose = (mime: string) => {
      if (mime === "image/png") return { mime, label: s.formatPng, ext: "png" };
      if (mime === "image/webp") return { mime, label: s.formatWebp, ext: "webp" };
      return { mime: "image/jpeg", label: s.formatJpeg, ext: "jpg" };
    };
    if (format === "jpeg") return choose("image/jpeg");
    if (format === "png") return choose("image/png");
    if (format === "webp") {
      const probe = document.createElement("canvas");
      probe.width = 2;
      probe.height = 2;
      if (probe.toDataURL("image/webp").startsWith("data:image/webp")) return choose("image/webp");
      return choose("image/jpeg");
    }
    return choose(sourceType);
  };

  const run = async () => {
    const img = imageRef.current;
    const source = sourceRef.current;
    if (!img || !source || !fileInfo) {
      fileInputRef.current?.focus();
      return;
    }
    const kb = parseFloat(kbTarget) || 0;
    const wantW = Math.round(parseFloat(widthTarget) || 0);
    const wantH = Math.round(parseFloat(heightTarget) || 0);
    const kbBytes = Math.max(0, Math.round(kb * 1024));
    const id = revision.current;
    const target = pickFormat(fileInfo.type);

    setRunError(null);
    resetResult();
    setState("working");
    setStage(s.stageReading);
    setProgress(8);

    try {
      // Both sides typed is the exact box a form demands; one typed side is a
      // floor, so a photo that already passes it is left at its own width.
      let width = img.naturalWidth;
      let height = img.naturalHeight;
      let exact = false;
      if (wantW && wantH) {
        width = wantW;
        height = wantH;
        exact = true;
      } else if (wantW && width < wantW) {
        const k = wantW / width;
        width = wantW;
        height = Math.max(1, Math.round(height * k));
      } else if (wantH && height < wantH) {
        const k = wantH / height;
        height = wantH;
        width = Math.max(1, Math.round(width * k));
      }
      if (width * height > MAX_AREA || Math.max(width, height) > MAX_SIDE) {
        // Stay inside what a canvas can hold; report what was reached.
        const shrink = Math.min(1, Math.sqrt(MAX_AREA / (width * height)), MAX_SIDE / Math.max(width, height));
        width = Math.max(1, Math.floor(width * shrink));
        height = Math.max(1, Math.floor(height * shrink));
      }

      // An oversized KB request can still return an honest partial result.
      const options = { width, height, exact, mime: target.mime, kbBytes: Math.min(kbBytes, MAX_BYTES) };
      const onPass = (pass: number) => {
        if (id !== revision.current) return;
        setStage(pass === 1 ? s.stageRaising : `${s.stageRaising} (${pass})`);
        setProgress(16 + pass * 8);
      };
      let output = await renderInWorker(source, options, onPass);
      if (id !== revision.current) return;
      if (!output) {
        // Old browsers without worker canvas still use one bounded draw.
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        try {
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Canvas unavailable");
          drawImageSize(context, img, img.naturalWidth, img.naturalHeight, options);
          const blob = await withDeadline(encodeImageSize(options, (quality) => new Promise((resolve, reject) => {
            canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Image encoding failed")), target.mime, quality);
          }), onPass));
          const url = URL.createObjectURL(blob);
          try {
            const result = new Image();
            result.src = url;
            await withDeadline(result.decode());
            output = { blob, width: result.naturalWidth, height: result.naturalHeight };
          } finally {
            URL.revokeObjectURL(url);
          }
        } finally {
          canvas.width = canvas.height = 0;
        }
      }
      if (id !== revision.current) return;
      const { blob } = output;
      width = output.width;
      height = output.height;
      setStage(s.stageWriting);

      const rows: Verdict[] = [];
      if (kbBytes) {
        rows.push({
          label: s.weight,
          value: `${blob.size.toLocaleString("en-US")} bytes (${formatSize(blob.size)})`,
          pass: blob.size >= kbBytes,
        });
      }
      rows.push({
        label: s.pixels,
        value: formatDims(width, height),
        pass: wantW || wantH
          ? exact
            ? width === wantW && height === wantH
            : (!wantW || width >= wantW) && (!wantH || height >= wantH)
          : true,
      });
      if (format !== "same") {
        rows.push({ label: s.format, value: target.label, pass: true });
      }

      const targetParts: string[] = [];
      if (kbBytes) targetParts.push(`Minimum ${kb} KB`);
      if (wantW && wantH) targetParts.push(formatDims(wantW, wantH));
      else if (wantW) targetParts.push(`At least ${wantW} px wide`);
      else if (wantH) targetParts.push(`At least ${wantH} px tall`);
      if (format !== "same") targetParts.push(target.label);
      const noTargetText = "No target typed, so the file was re-encoded at its own size";
      const outSize = formatSize(blob.size);
      const ratio = kbBytes ? Math.min(1, blob.size / kbBytes) : 1;

      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;

      setFinished({
        url,
        bytes: blob.size,
        width,
        height,
        formatLabel: target.label,
        extension: target.ext,
        fileName: `${baseName(fileInfo.name)}-${width}x${height}.${target.ext}`,
        rows,
        sizeText: outSize,
        targetText: targetParts.length ? targetParts.join(" · ") : noTargetText,
        share: ratio,
        minLabel: kbBytes ? `Minimum ${kb} KB` : `${formatDims(width, height)}`,
      });
      setProgress(100);
      setState("result");
    } catch {
      if (id !== revision.current) return;
      setRunError({ title: s.errProcess, hint: s.errProcessHint });
      setState("ready");
    }
  };

  const onPrimary = () => {
    if (state === "working") return;
    if (state !== "ready") {
      openPicker();
      return;
    }
    void run();
  };

  const startOver = () => {
    revision.current++;
    sourceRef.current = null;
    if (fileInputRef.current) fileInputRef.current.value = "";
    resetResult();
    setFileInfo(null);
    imageRef.current = null;
    setFileError(null);
    setState("idle");
    window.requestAnimationFrame(() => fileInputRef.current?.focus());
  };

  return (
    <div
      className="ss-tool"
      id="image-size-tool"
      data-capability="raise-image-size"
      data-operation="raise-image-size"
      data-state={fileError || runError ? "error" : state}
    >
      <div
        className={`iis-drop ss-drop${dragOver ? " is-over" : ""}${fileError ? " is-error" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          const dropped = event.dataTransfer?.files?.[0];
          if (dropped) readFile(dropped);
        }}
      >
        <input
          ref={fileInputRef}
          id="iis-file"
          name="source"
          type="file"
          data-tool-input="source"
          accept="image/jpeg,image/png,image/webp"
          className="iis-input"
          onChange={onInputChange}
          aria-label={s.chooseFile}
        />
        <svg className="iis-drop-icon" width="34" height="34" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 16V4" />
          <path d="m7 9 5-5 5 5" />
          <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
        </svg>
        <p className="iis-drop-title">{s.dropTitle}</p>
        <p className="iis-drop-hint">{s.dropHint}</p>
        <label className="iis-choose" htmlFor="iis-file" onClick={() => { if (fileInputRef.current) fileInputRef.current.value = ""; }}>
          {s.chooseFile}
        </label>
        {fileError ? (
          <div className="iis-err" role="alert">
            <p className="iis-err-line">
              <strong>{fileError.title}</strong>
              {fileError.hint}
            </p>
            <p className="iis-err-retry">{s.errRetry}</p>
          </div>
        ) : null}
      </div>

      <div className="iis-file">
        <span className="iis-file-name">{fileInfo?.name}</span>
        <span className="iis-file-meta">
          {fileInfo ? `${formatDims(fileInfo.width, fileInfo.height)} · ${formatSize(fileInfo.bytes)}` : ""}
        </span>
        <label className="iis-change" htmlFor="iis-file" onClick={() => { if (fileInputRef.current) fileInputRef.current.value = ""; }}>
          {s.changeFile}
        </label>
      </div>

      <div className="iis-fields">
        <label className="iis-field">
          <span className="iis-field-label">{s.minKb}</span>
          <input
            id="target-kb"
            name="target-kb"
            data-tool-input="target-kb"
            className="iis-field-control"
            type="number"
            inputMode="numeric"
            min="1"
            step="1"
            placeholder="100"
            value={kbTarget}
            onChange={(event) => setKbTarget(event.target.value)}
          />
        </label>
        <label className="iis-field">
          <span className="iis-field-label">{s.minWidth}</span>
          <input
            id="target-width"
            name="target-width"
            data-tool-input="target-width"
            className="iis-field-control"
            type="number"
            inputMode="numeric"
            min="1"
            step="1"
            placeholder="1200"
            value={widthTarget}
            onChange={(event) => setWidthTarget(event.target.value)}
          />
        </label>
        <label className="iis-field">
          <span className="iis-field-label">{s.minHeight}</span>
          <input
            id="target-height"
            name="target-height"
            data-tool-input="target-height"
            className="iis-field-control"
            type="number"
            inputMode="numeric"
            min="1"
            step="1"
            placeholder="1800"
            value={heightTarget}
            onChange={(event) => setHeightTarget(event.target.value)}
          />
        </label>
            </div>

      <details className="ss-tool-more">
        <summary>{s.moreOptions}</summary>
        <div className="iis-fields iis-more-body">
          <label className="iis-field">
            <span className="iis-field-label">{s.outputFormat}</span>
            <select id="format" name="format" data-tool-input="format" className="iis-field-control" value={format} onChange={(event) => setFormat(event.target.value)}>
              <option value="same">{s.formatSame}</option>
              <option value="jpeg">{s.formatJpeg}</option>
              <option value="png">{s.formatPng}</option>
              <option value="webp">{s.formatWebp}</option>
            </select>
          </label>
        </div>
        <p className="iis-sample-line">
          <button type="button" className="iis-sample" onClick={() => void useSample()}>
            {s.samplePortrait}
          </button>
          <span className="iis-sample-hint">{s.samplePortraitHint}</span>
        </p>
      </details>

      <button
        id="run"
        type="button"
        data-tool-primary="raise-image-size"
        className="ss-primary iis-run"
        aria-disabled={state === "ready" || state === "working" ? "false" : "true"}
        aria-busy={state === "working"}
        aria-controls="image-size-tool"
        onClick={onPrimary}
      >
        <span className="iis-l-idle">{s.runIdle}</span>
        <span className="iis-l-ready">{s.runReady}</span>
        <span className="iis-l-work">{s.runWorking}</span>
      </button>

      <div className="iis-work" role="status" aria-live="polite">
        <p className="iis-work-title">{stage}</p>
        <div className="iis-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label={stage}>
          <div className="iis-bar-fill" style={{ width: `${progress}%` }} />
        </div>
        <p className="iis-work-note">{progress}%</p>
      </div>

      {runError ? (
        <p className="iis-run-err" role="alert">
          <strong>{runError.title}</strong>
          {runError.hint}
        </p>
      ) : null}

      <div className="iis-receipt" data-tool-output={finished ? "result" : undefined} aria-live="polite">
        <div className="iis-receipt-head">
          <span>{fileInfo?.name}</span>
          <span>{finished?.formatLabel}</span>
        </div>
        <p className="iis-figure-big">{finished?.sizeText}</p>
        <p className="iis-figure-sub">{finished?.targetText}</p>
        <div className="iis-rail" aria-hidden="true">
          <div className="iis-rail-fill" style={{ width: `${Math.round((finished?.share ?? 0) * 100)}%` }} />
          <div className="iis-rail-tick" />
        </div>
        <div className="iis-rail-legend">
          <span>{finished?.minLabel}</span>
          <span>{finished?.sizeText}</span>
        </div>
        <ul className="iis-rows">
          {(finished?.rows ?? []).map((row) => (
            <li className="iis-row" key={row.label}>
              <span className="iis-row-label">{row.label}</span>
              <span className="iis-row-value">{row.value}</span>
              <span className={`iis-verdict${row.pass ? "" : " is-fail"}`}>{row.pass ? s.pass : s.fail}</span>
            </li>
          ))}
        </ul>
        {finished ? (
          <a
            className="ss-primary iis-download"
            href={finished.url}
            download={finished.fileName}
            onClick={() => track("export", { format: finished.extension })}
          >
            {s.download}
          </a>
        ) : null}
        <button type="button" className="iis-again" onClick={startOver}>
          {s.again}
        </button>
      </div>


    </div>
  );
}
