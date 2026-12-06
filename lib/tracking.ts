// Shipsite starter: first-party event instrumentation, client side
// (measurement contract, .shipsite/plan/owner-accounts.md "Analytics").
//
// The inline snippet that <TrackingSnippet /> renders into every page owns the
// actual reporting (page_view on every view, the funnel delegate, the
// /api/_site/events POST). This module is what the site's own components call
// at the funnel's moments: window.shipsTrack when the snippet is installed,
// otherwise a push into window.__shipsiteEvents — the queue the snippet
// drains, so an event is delivered no matter which side came first.
//
// This site's measurement mode is "aggregate" (lib/site-config.json
// runtimePrivacy.analytics): events are anonymous counts — no sid, nothing
// kept in the browser beyond this session.

declare global {
  interface Window {
    __shipsiteEvents?: { name: string; path: string; at: string; props?: Record<string, unknown> }[];
    shipsTrack?: (name: string, props?: Record<string, unknown>) => void;
  }
}

/** Report one funnel event (tool_start, result, ...). Safe before hydration. */
export function funnel(name: string, props?: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  const track = window.shipsTrack;
  if (typeof track === "function") {
    track(name, props);
    return;
  }
  const queue = (window.__shipsiteEvents ??= []);
  queue.push({
    name,
    path: typeof location === "undefined" ? "/" : location.pathname,
    at: new Date().toISOString(),
    ...(props ? { props } : {}),
  });
}

// ---- Task attempts (owner-accounts.md "Events") ----
// Every task event carries an in-memory attempt_id made for this page load
// (no cookie, storage or cross-visit identifier). task_start fires for the
// attempt's first start; a later start of the same open attempt carries
// retry:true; result/task_error settle the attempt; a start of a settled
// attempt is a new attempt (renewIfSettled, called by the tool right before
// task_start — an adjust after a result is its own attempt, and a mint a
// gesture made that never started is kept, so export joins the right job).
let attemptId = "";
let attemptStarted = false;
let attemptSettled = false;

const rid = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("");

/** A new attempt: the visitor's press or new input that intends one job. */
export function newAttempt(): string {
  attemptId = rid();
  attemptStarted = false;
  attemptSettled = false;
  return attemptId;
}

/** The current attempt's id ("" before the first one). */
export function attemptIdOf(): string {
  return attemptId;
}

/** A start of a settled attempt is a new attempt (an adjust after a result). */
export function renewIfSettled(): void {
  if (attemptId && attemptSettled) newAttempt();
}

/** Report a task event: tool_start (task_start), result (task_complete) or task_error. */
export function task(name: "tool_start" | "result" | "task_error", props: Record<string, unknown> = {}): void {
  if (name === "tool_start") {
    if (!attemptId) attemptId = rid();
    else if (attemptStarted && !attemptSettled) props = { ...props, retry: true };
    attemptStarted = true;
  }
  funnel(name, { attempt_id: attemptId, ...props });
  if (name === "result" || name === "task_error") attemptSettled = true;
}

// ---- Tool jobs (owner-accounts.md "Events": tool_job) ----
// One record per job of the tool, describing the job without its content:
// armed at tool_start with the tool's own numeric traits, settled at the
// result or the failure (ms measured start→that point), and reported once —
// at the visitor's first action after that (download, adjust, retry, another)
// or on leaving the page with the result or failure still showing. The
// pagehide report rides funnel's reporter (sendBeacon, keepalive fallback).
let jobArmed = false;
let jobSettled = false;
let jobStart = 0;
let jobProps: Record<string, unknown> | null = null;

/** A job begins: its own traits (formats, megapixels), never file contents. */
export function armJob(traits: Record<string, unknown>): void {
  jobArmed = true;
  jobSettled = false;
  jobStart = Date.now();
  jobProps = { ...traits };
}

/** The job reached its result or its failure. */
export function settleJob(outcome: "ok" | "error", reason?: string): void {
  if (!jobArmed || !jobProps) return;
  jobSettled = true;
  jobProps = { ...jobProps, outcome, ...(reason ? { reason } : {}), ms: Date.now() - jobStart };
}

/** A settled job is open: the visitor's next action should flush it. */
export function jobSettledOf(): boolean {
  return jobArmed && jobSettled;
}

/** Report the job once: what the visitor did with its result or failure. */
export function flushJob(next: "play" | "download" | "adjust" | "retry" | "another" | "leave"): void {
  if (!jobArmed || !jobProps) return;
  jobArmed = false;
  const props = jobProps;
  jobProps = null;
  funnel("tool_job", { ...props, ...(jobSettled ? {} : { outcome: "stopped" }), next, lane: "device" });
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    if (jobArmed) flushJob("leave");
  });
}
