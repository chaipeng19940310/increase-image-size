"use client";

// The tool: read one image in the browser, raise it to the minimum file size
// and the minimum pixel width and height a form asks for, and hand back the
// finished file with its exact bytes, pixels and format, one verdict per
// target. Nothing is uploaded: every byte stays in this tab.

import { useCallback, useEffect, useRef, useState } from "react";
import { drawImageSize, encodeImageSize, type ImageSizeRender } from "@/lib/image-size-render";
import type { UiStrings } from "@/lib/ui-strings";
import { track } from "@/lib/shipsite-events";
import { LimitCard, OfferCard } from "@/components/Paywall";
import { ENTRY_OFFER, PLANS, FREE_MAX_BYTES, PRO_MAX_BYTES } from "@/lib/plans";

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

type BatchRow = {
  name: string;
  sizeText: string;
  passAll: boolean;
  url: string;
  fileName: string;
  extension: string;
};

type PlanInfo = {
  paid: boolean;
  tier: string;
  perTask: number;
  perMonth: number;
  remaining: number | null;
  resetsAt: string | null;
};

type PresetItem = { name: string; kb: string; width: string; height: string; format: string };

const PRO_IMAGES_PER_TASK = PLANS.find((plan) => plan.id === "pro")?.limits.imagesPerTask ?? 30;
const PRO_PRESET_SLOTS = PLANS.find((plan) => plan.id === "pro")?.limits.presets ?? 10;

const MAX_BYTES = 25 * 1024 * 1024;
const MAX_SIDE = 12000;
const MAX_AREA = 40_000_000;

function formatSize(bytes: number): string {
  const kb = bytes / 1024;
  if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB`;
  return `${Math.round(kb)} KB`;
}

function formatDims(width: number, height: number): string {
  return `${width} × ${height} px`;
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

export default function ImageSizeTool({
  strings: s,
  initialKb,
  initialWidth,
  sampleSrc,
  sampleLabel,
  sampleHint,
}: {
  strings: UiStrings;
  /** A page whose floor is already decided opens with it filled in ("" opens with neither field set). */
  initialKb?: string;
  /** The pixel-floor page opens with a minimum width instead of a KB floor. */
  initialWidth?: string;
  /** The worked example hands its own photo to the tool so the visitor can reproduce it. */
  sampleSrc?: string;
  sampleLabel?: string;
  sampleHint?: string;
}) {
  const [state, setState] = useState<ToolState>("idle");
  const [fileInfo, setFileInfo] = useState<{ name: string; type: string; width: number; height: number; bytes: number } | null>(null);
  // A page whose visitor arrives with the target already decided (the KB page)
  // opens with that floor filled in; the field stays editable either way.
  const [kbTarget, setKbTarget] = useState(initialKb ?? "50");
  const [widthTarget, setWidthTarget] = useState(initialWidth ?? "");
  const [heightTarget, setHeightTarget] = useState("");
  const [format, setFormat] = useState("same");
  const [dragOver, setDragOver] = useState(false);
  const [fileError, setFileError] = useState<{ title: string; hint: string; reason: string } | null>(null);
  const [runError, setRunError] = useState<{ title: string; hint: string; reason: string } | null>(null);
  const [stage, setStage] = useState(s.stageReading);
  const [progress, setProgress] = useState(0);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [plan, setPlan] = useState<PlanInfo>({ paid: false, tier: "free", perTask: 1, perMonth: 0, remaining: null, resetsAt: null });
  const [showLimitCard, setShowLimitCard] = useState(false);
  const [limitExtra, setLimitExtra] = useState(0);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [batch, setBatch] = useState<{ total: number; done: number; rows: BatchRow[] } | null>(null);
  const [batchNote, setBatchNote] = useState<string | null>(null);
  const [quotaStop, setQuotaStop] = useState<{ resetsAt: string } | null>(null);
  const [presets, setPresets] = useState<PresetItem[]>([]);
  const [presetNote, setPresetNote] = useState<string | null>(null);

  const imageRef = useRef<HTMLImageElement | null>(null);
  const fileInfoRef = useRef<{ name: string; type: string; width: number; height: number; bytes: number } | null>(null);
  const sourceRef = useRef<File | null>(null);
  const revision = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const resultUrlRef = useRef<string | null>(null);
  const receiptRef = useRef<HTMLDivElement | null>(null);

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

  // What this visitor's plan allows, once on mount: the free lane needs no
  // account; a paid plan brings its batch size and this month's report pool.
  useEffect(() => {
    let alive = true;
    fetch("/api/pay/plan", { signal: AbortSignal.timeout(8000) })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { paid?: boolean; tier?: string; remaining?: number; resets_at?: unknown; limits?: Record<string, unknown> } | null) => {
        if (!alive || !data) return;
        const paid = data.paid === true;
        const limits = data.limits ?? {};
        setPlan({
          paid,
          tier: String(data.tier ?? (paid ? "pro" : "free")),
          perTask: Math.max(1, Number(paid ? limits.batch_images_per_task : 1) || (paid ? 30 : 1)),
          perMonth: Number(limits.size_report_images_per_month) || 0,
          remaining: paid ? Math.max(0, Number(data.remaining) || 0) : null,
          resetsAt: paid && typeof data.resets_at === "string" ? data.resets_at : null,
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Saved presets live on this device (a browser tool keeps its own memory);
  // a paid plan stores up to 10 so a recurring form's targets are one tap.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("iis-presets");
      if (raw) setPresets(JSON.parse(raw) as PresetItem[]);
    } catch {}
  }, []);

  // The result lands where the visitor is looking: when a receipt appears
  // off-screen (a phone run, or the worked sample started lower on the
  // page), the page brings it into view; a receipt already beside the
  // controls does not move the page.
  useEffect(() => {
    if (!finished) return;
    const node = receiptRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = reduce ? "auto" : "smooth";
    if (rect.top < 96) {
      window.scrollBy({ top: rect.top - 96, behavior });
    } else if (rect.top > window.innerHeight * 0.45) {
      window.scrollBy({ top: rect.top - window.innerHeight * 0.3, behavior });
    }
  }, [finished]);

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
    async (file: File, keep?: boolean) => {
      const id = ++revision.current;
      if (!keep) resetResult();
      setFileInfo(null);
      fileInfoRef.current = null;
      imageRef.current = null;
      sourceRef.current = null;
      setState("idle");
      setFileError(null);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
        setFileError({ title: s.errNotImage, hint: s.errNotImageHint, reason: "not-image" });
        return false;
      }
      if (file.size > (plan.paid ? PRO_MAX_BYTES : FREE_MAX_BYTES)) {
        setFileError({ title: s.errTooLarge, hint: s.errTooLargeHint, reason: "too-large" });
        return false;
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
        const loadedInfo = { name: file.name, type: file.type, width: img.naturalWidth, height: img.naturalHeight, bytes: file.size };
        fileInfoRef.current = loadedInfo;
        setFileInfo(loadedInfo);
        setState("ready");
        return true;
      } catch {
        if (id !== revision.current) return;
        URL.revokeObjectURL(url);
        objectUrlRef.current = null;
        setFileError({ title: s.errUnreadable, hint: s.errUnreadableHint, reason: "unreadable" });
      }
    },
    [resetResult, s, plan],
  );

  const onInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    // The chosen files stay on the input (they are what the visitor picked);
    // the value is cleared when the picker is opened again, so picking the
    // same file a second time still fires a change.
    const files = Array.from(event.target.files ?? []);
    if (files.length) takeFiles(files);
  };

  const openPicker = () => {
    const input = fileInputRef.current;
    if (!input) return;
    input.value = "";
    input.focus();
    input.click();
  };

  const useSample = async () => {
    const sampleUrl = sampleSrc ?? "/images/portrait-input.jpg";
    const id = ++revision.current;
    try {
      const response = await fetch(sampleUrl, { cache: "force-cache", signal: AbortSignal.timeout(JOB_DEADLINE) });
      if (!response.ok) throw new Error("sample");
      const blob = await response.blob();
      if (id === revision.current) await readFile(new File([blob], sampleUrl.split("/").pop() ?? "portrait-input.jpg", { type: "image/jpeg" }));
    } catch {
      if (id !== revision.current) return;
      setFileError({ title: s.errUnreadable, hint: s.errUnreadableHint, reason: "sample-unreadable" });
    }
  };

  // What arrives at the picker, inside the visitor's plan: Free holds one
  // image per task and answers a second one right here (never silently); a
  // paid plan queues up to its batch size into one task.
  const takeFiles = (files: File[]) => {
    if (!files.length) return;
    if (!plan.paid) {
      const single = files[0];
      if (files.length > 1 || finished) {
        setShowLimitCard(true);
        setLimitExtra(Math.max(1, files.length - 1));
        setPendingFile(files.length > 1 ? null : single);
        if (files.length === 1) return;
        void readFile(single);
        return;
      }
      setShowLimitCard(false);
      setPendingFile(null);
      void readFile(single);
      return;
    }
    const queue = files.slice(0, plan.perTask);
    const dropped = files.length - queue.length;
    setShowLimitCard(false);
    setPendingFile(null);
    setBatchNote(dropped > 0 ? s.batchTooMany.replace("{n}", String(dropped)).replace("{m}", String(plan.perTask)) : null);
    if (queue.length === 1) {
      void readFile(queue[0]);
      return;
    }
    void runQueue(queue);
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

  const processCurrent = async (preset?: { kb?: string; claim?: boolean; index?: number; total?: number; keepPrevious?: boolean }): Promise<Finished | "quota" | null> => {
    const img = imageRef.current;
    const source = sourceRef.current;
    const info = fileInfoRef.current;
    if (!img || !source || !info) {
      fileInputRef.current?.focus();
      return null;
    }
    const kbRaw = preset?.kb ?? kbTarget;
    const kbTyped = kbRaw.trim() !== "";
    const wantWTyped = widthTarget.trim() !== "";
    const wantHTyped = heightTarget.trim() !== "";
    const kb = kbTyped ? parseFloat(kbRaw) || 0 : 0;
    const wantW = wantWTyped ? Math.round(parseFloat(widthTarget) || 0) : 0;
    const wantH = wantHTyped ? Math.round(parseFloat(heightTarget) || 0) : 0;
    const kbBytes = Math.max(0, Math.round(kb * 1024));
    // A typed target below 1 is a mistyped floor, not "no target": answer with
    // an error by the control that caused it and keep the file already chosen.
    if ((kbTyped && kb < 1) || (wantWTyped && wantW < 1) || (wantHTyped && wantH < 1)) {
      resetResult();
      setRunError({ title: s.errTargetMin, hint: s.errTargetMinHint, reason: "target-too-small" });
      return null;
    }
    const id = revision.current;
    const target = pickFormat(info.type);

    // A paid report is metered before the work: the claim names this one
    // image, and a 429 answer pauses the queue until the month renews. A
    // meter that cannot be reached never stops the visitor's own file.
    if (preset?.claim && plan.paid) {
      try {
        const requestId = typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const claimResponse = await fetch("/api/pay/report/claim", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ requestId }),
          signal: AbortSignal.timeout(8000),
        });
        const claimData = (await claimResponse.json().catch(() => null)) as { resets_at?: string; remaining?: number } | null;
        if (claimResponse.status === 429) {
          setQuotaStop({ resetsAt: String(claimData?.resets_at ?? plan.resetsAt ?? "") });
          setState("ready");
          return "quota";
        }
        if (claimResponse.ok && claimData && typeof claimData.remaining === "number") {
          const remaining = Math.max(0, Math.round(claimData.remaining));
          setPlan((previous) => ({ ...previous, remaining }));
        }
      } catch {}
    }

    setRunError(null);
    if (preset?.keepPrevious) {
      setFinished(null);
      setProgress(0);
    } else {
      resetResult();
    }
    setState("working");
    setStage(s.stageReading);
    setProgress(8);
    if (preset?.index && preset?.total) setStage(s.batchStage.replace("{n}", String(preset.index)).replace("{m}", String(preset.total)));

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
      if (id !== revision.current) return null;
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
      if (id !== revision.current) return null;
      const { blob } = output;
      width = output.width;
      height = output.height;
      setStage(s.stageWriting);

      const rows: Verdict[] = [];
      if (kbBytes) {
        // Both kilobyte readings a form may use, each with its own verdict:
        // the decimal reading (1 KB = 1,000 bytes) and the binary one (1,024).
        const out = blob.size.toLocaleString("en-US");
        const decimalFloor = Math.round(kb * 1000);
        rows.push({
          label: `${s.weight} · ${s.floorDecimal}`,
          value: `${decimalFloor.toLocaleString("en-US")} ${s.bytesWord} — ${out} ${s.bytesWord} ${s.outWord}`,
          pass: blob.size >= decimalFloor,
        });
        rows.push({
          label: `${s.weight} · ${s.floorBinary}`,
          value: `${kbBytes.toLocaleString("en-US")} ${s.bytesWord} — ${out} ${s.bytesWord} ${s.outWord}`,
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
      if (kbBytes) targetParts.push(`${s.targetMinimum} ${kb} KB`);
      if (wantW && wantH) targetParts.push(formatDims(wantW, wantH));
      else if (wantW) targetParts.push(`${s.atLeast} ${wantW} ${s.pxWide}`);
      else if (wantH) targetParts.push(`${s.atLeast} ${wantH} ${s.pxTall}`);
      if (format !== "same") targetParts.push(target.label);
      const noTargetText = s.noTargetText;
      const outSize = formatSize(blob.size);
      const ratio = kbBytes ? Math.min(1, blob.size / kbBytes) : 1;

      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;

      const done: Finished = {
        url,
        bytes: blob.size,
        width,
        height,
        formatLabel: target.label,
        extension: target.ext,
        fileName: `${baseName(info.name)}-${width}x${height}.${target.ext}`,
        rows,
        sizeText: outSize,
        targetText: targetParts.length ? targetParts.join(" · ") : noTargetText,
        share: ratio,
        minLabel: kbBytes ? `${s.targetMinimum} ${kb} KB` : `${formatDims(width, height)}`,
      };
      setFinished(done);
      setProgress(100);
      setState("result");
      return done;
    } catch {
      if (id !== revision.current) return null;
      setRunError({ title: s.errProcess, hint: s.errProcessHint, reason: "process-failed" });
      setState("ready");
      return null;
    }
  };

  const run = (preset?: { kb?: string }) => processCurrent({ kb: preset?.kb, claim: true });

  // A paid batch: one task, up to the plan's images per task, each metered
  // before it runs; earlier results stay downloadable as later ones finish.
  const runQueue = async (files: File[]) => {
    const rows: BatchRow[] = [];
    setBatch({ total: files.length, done: 0, rows: [] });
    setQuotaStop(null);
    for (let index = 0; index < files.length; index++) {
      setBatch((current) => (current ? { ...current, done: index, rows: [...rows] } : current));
      const loaded = await readFile(files[index], index > 0);
      if (!loaded) continue;
      const outcome = await processCurrent({ claim: true, index: index + 1, total: files.length, keepPrevious: index > 0 });
      if (outcome === "quota") break;
      if (outcome) {
        rows.push({
          name: outcome.fileName,
          sizeText: outcome.sizeText,
          passAll: outcome.rows.every((row) => row.pass),
          url: outcome.url,
          fileName: outcome.fileName,
          extension: outcome.extension,
        });
        setBatch((current) => (current ? { ...current, done: index + 1, rows: [...rows] } : current));
      }
    }
    setBatch((current) => (current ? { ...current, done: Math.max(current.done, rows.length) } : current));
  };

  const persistPresets = (next: PresetItem[]) => {
    setPresets(next);
    try {
      window.localStorage.setItem("iis-presets", JSON.stringify(next));
    } catch {}
  };

  const savePreset = () => {
    const parts: string[] = [];
    if (kbTarget.trim()) parts.push(`${kbTarget.trim()} KB`);
    if (widthTarget.trim()) parts.push(`${widthTarget.trim()} px wide`);
    if (heightTarget.trim()) parts.push(`${heightTarget.trim()} px tall`);
    if (format !== "same") parts.push(format.toUpperCase());
    if (!parts.length) {
      setPresetNote(s.presetEmpty);
      return;
    }
    if (presets.length >= PRO_PRESET_SLOTS) {
      setPresetNote(s.presetFull);
      return;
    }
    const name = parts.join(" · ");
    persistPresets([...presets.filter((item) => item.name !== name), { name, kb: kbTarget, width: widthTarget, height: heightTarget, format }]);
    setPresetNote(null);
  };

  const applyPreset = (preset: PresetItem) => {
    setKbTarget(preset.kb);
    setWidthTarget(preset.width);
    setHeightTarget(preset.height);
    setFormat(preset.format);
    setPresetNote(null);
  };

  const removePreset = (name: string) => {
    persistPresets(presets.filter((item) => item.name !== name));
  };

  const onPrimary = () => {
    if (state === "working") return;
    if (state !== "ready") {
      openPicker();
      return;
    }
    void run();
  };

  // The worked receipt on the page hands this exact job to the tool: the
  // sample portrait and the target its numbers were measured at, so a visitor
  // can reproduce the sample on the real engine and then edit or undo freely.
  useEffect(() => {
    const onSampleRun = () => {
      void (async () => {
        await useSample();
        // The worked example stays out of every count: it claims no report.
        await processCurrent({ claim: false });
      })();
    };
    window.addEventListener("iis:sample-run", onSampleRun);
    return () => window.removeEventListener("iis:sample-run", onSampleRun);
  });

  const startOver = () => {
    revision.current++;
    sourceRef.current = null;
    if (fileInputRef.current) fileInputRef.current.value = "";
    resetResult();
    setFileInfo(null);
    fileInfoRef.current = null;
    imageRef.current = null;
    setFileError(null);
    setBatch(null);
    setShowLimitCard(false);
    setQuotaStop(null);
    setBatchNote(null);
    setState("idle");
    const held = pendingFile;
    setPendingFile(null);
    if (held) void readFile(held);
    window.requestAnimationFrame(() => fileInputRef.current?.focus());
  };

  return (
    <div
      className="ss-tool"
      id="image-size-tool"
      data-capability="raise-image-size"
      data-operation="raise-image-size"
      data-state={fileError || runError ? "error" : state}
      data-task-reason={fileError?.reason ?? runError?.reason}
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
          const dropped = Array.from(event.dataTransfer?.files ?? []);
          if (dropped.length) takeFiles(dropped);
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

      {showLimitCard ? (
        <div className="iis-limit">
          <LimitCard
            offer={ENTRY_OFFER}
            title={limitExtra > 1 ? s.limitCardTitleMulti.replace("{n}", String(limitExtra)) : s.limitCardTitle}
            limit={{ free: 1, paid: PRO_IMAGES_PER_TASK, unit: "images per task" }}
            freeLabel={s.planFree}
            paidLabel={s.planPro}
            formatValue={(value) => `${value} image${value === 1 ? "" : "s"} per task`}
            workaround={pendingFile ? s.limitCardWorkaroundHold : s.limitCardWorkaround}
            id="iis-limit"
          />
        </div>
      ) : null}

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
          <div className="iis-presets">
            {plan.paid ? (
              <>
                <button type="button" className="iis-preset-save" onClick={savePreset}>
                  {s.presetSave}
                </button>
                {presetNote ? (
                  <p className="iis-preset-note" role="status">
                    {presetNote}
                  </p>
                ) : null}
                {presets.length ? (
                  <ul className="iis-preset-list">
                    {presets.map((preset) => (
                      <li className="iis-preset-item" key={preset.name}>
                        <button type="button" className="iis-preset-apply" onClick={() => applyPreset(preset)}>
                          {preset.name}
                        </button>
                        <button
                          type="button"
                          className="iis-preset-remove"
                          aria-label={`${s.presetRemove}: ${preset.name}`}
                          onClick={() => removePreset(preset.name)}
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            ) : (
              <p className="iis-preset-hint">{s.presetHintFree}</p>
            )}
          </div>
        </div>
        <p className="iis-sample-line">
          <button type="button" className="iis-sample" onClick={() => void useSample()}>
            {sampleLabel ?? s.samplePortrait}
          </button>
          <span className="iis-sample-hint">{sampleHint ?? s.samplePortraitHint}</span>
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

      {plan.paid ? (
        <p className="iis-plan-badge">
          {s.planBadgePro} · {s.planBadgeRemaining.replace("{n}", String(plan.remaining ?? 0)).replace("{m}", String(plan.perMonth || 300))}
        </p>
      ) : null}
      {batchNote ? <p className="iis-batch-note">{batchNote}</p> : null}
      {quotaStop ? (
        <div className="iis-quota" role="alert" data-task-reason="quota-exhausted">
          <p className="iis-quota-line">
            <strong>{s.quotaTitle}</strong>{" "}
            {s.quotaBody
              .replace(
                "{date}",
                quotaStop.resetsAt && !Number.isNaN(Date.parse(quotaStop.resetsAt))
                  ? new Date(quotaStop.resetsAt).toLocaleDateString("en-US", { month: "long", day: "numeric" })
                  : s.quotaWhenRenews,
              )
              .replace("{m}", String(plan.perMonth || 300))}
          </p>
          <a className="iis-quota-link" href="/api/pay/portal">
            {s.manageBilling}
          </a>
        </div>
      ) : null}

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

      <div ref={receiptRef} className="iis-receipt" data-tool-output={finished ? "result" : undefined} aria-live="polite">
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

      {finished && !plan.paid && !showLimitCard ? (
        <OfferCard
          offer={ENTRY_OFFER}
          title={s.offerResultTitle}
          bullets={s.offerResultBullets}
          workaround={s.offerResultWorkaround}
        />
      ) : null}

      {batch && batch.rows.length ? (
        <div className="iis-batch" data-tool-output={batch.done >= batch.total ? "result" : undefined}>
          <p className="iis-batch-line" role="status">
            {batch.done >= batch.total
              ? s.batchDone.replace("{n}", String(batch.rows.length)).replace("{m}", String(batch.total))
              : s.batchProgress.replace("{n}", String(batch.done + 1)).replace("{m}", String(batch.total))}
          </p>
          <ul className="iis-batch-rows">
            {batch.rows.map((row, index) => (
              <li className="iis-batch-row" key={`${row.fileName}-${index}`}>
                <span className="iis-batch-name">{row.name}</span>
                <span className="iis-batch-size">{row.sizeText}</span>
                <span className={`iis-verdict${row.passAll ? "" : " is-fail"}`}>{row.passAll ? s.pass : s.fail}</span>
                <a
                  className="iis-batch-get"
                  href={row.url}
                  download={row.fileName}
                  onClick={() => track("export", { format: row.extension, batch: "true" })}
                >
                  {s.download}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}


    </div>
  );
}
