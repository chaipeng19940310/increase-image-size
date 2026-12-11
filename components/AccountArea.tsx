"use client";

// The header's account area (Shipsite's starter; the site's engineer owns the file once it is in the tree).
// Owner, 2026-12-04 (bpmfinderonline.com): "Sign-in usually sits at the top right, isn't it? I signed in successfully
// and nothing changed." Render <AccountArea /> at the header's right end, after the nav links, and
// <AccountArea layout="list" /> in the phone menu. Its look is the site's: the CSS variables its globals.css defines
// (--accent, --on-accent, --surface, --text, --text-muted, --line, --radius, --radius-control); every word is a prop.
//
//   - Signed out: one "Sign in" control (data-shipsite-google-login) from GET /api/auth/config: ready, a link to
//     /api/auth/google/start?returnTo=<this page>; not ready or no answer, a disabled "Sign-in coming soon" button.
//   - Signed in: the avatar (the Google picture, else the initial) and the name or the email before the @
//     (data-shipsite-account), opening a menu: the plan, Manage subscription (/api/pay/portal) for a subscriber or
//     Upgrade (/pricing/) on the free plan, and Sign out (POST /api/auth/logout with X-Requested-With: fetch,
//     data-shipsite-sign-out — a button that fetches, never a bare link to the API).
//   - The state is read from GET /api/auth/me on every page load and on pageshow (a page restored by Back), so the page
//     the Google sign-in returns to shows the account at once, with no manual refresh. /api/auth/me is asked only
//     while the readable shipsite_session_hint cookie says a session is stored: a signed-out visit logs no 401.
//
// The Worker's side (read_plan("owner-accounts.md"), sign-in): GET /api/auth/me answers
// {"signedIn": true, "user": {"email", "name", "picture"}, "plan": "<tier id>"|"free", "subscription": true|false}
// for a session, 401 without one; POST /api/auth/logout ends it and clears both cookies — and answers 303 to the
// home page when the request is a browser navigation (a form post or link, an Accept for text/html, no fetch
// marker), so signing out never leaves a raw {"ok":true} page on screen; a fetch keeps the JSON answer.

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";

export type AccountUser = { email: string; name: string | null; picture: string | null };
export type Account =
  | { status: "loading" }
  | { status: "signed-out"; signInReady: boolean }
  | { status: "signed-in"; user: AccountUser; plan: string; subscription: boolean };

const HINT_COOKIE = "shipsite_session_hint";

let current: Account = { status: "loading" };
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();
const publish = (next: Account) => { current = next; listeners.forEach((listener) => listener()); };

function hasSessionHint(): boolean {
  return typeof document !== "undefined" && document.cookie.split(";").some((part) => part.trim().startsWith(`${HINT_COOKIE}=`));
}

function clearSessionHint(): void {
  try { document.cookie = `${HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`; } catch { /* no cookie access */ }
}

/** The signed-in user in an account answer, whatever its envelope ({data: …}, signedIn or authenticated). */
export function accountOf(body: unknown): { user: AccountUser; plan: string; subscription: boolean } | null {
  const outer = body && typeof body === "object" ? body as Record<string, unknown> : null;
  const data = outer && outer.data && typeof outer.data === "object" ? outer.data as Record<string, unknown> : outer;
  if (!data || data.signedIn === false || data.authenticated === false) return null;
  const raw = data.user && typeof data.user === "object" ? data.user as Record<string, unknown> : null;
  const email = String(raw?.email ?? data.email ?? "").trim();
  if (!email && !raw?.name) return null;
  const plan = String(data.plan ?? raw?.plan ?? "free").trim() || "free";
  return {
    user: { email, name: raw?.name ? String(raw.name) : null, picture: typeof raw?.picture === "string" && /^https:\/\//.test(raw.picture) ? raw.picture : null },
    plan,
    subscription: data.subscription === true || (data.subscription === undefined && plan !== "free"),
  };
}

async function readAccount(): Promise<void> {
  const readiness = fetch("/api/auth/config", { credentials: "same-origin", headers: { accept: "application/json" }, cache: "no-store" })
    .then((response) => response.ok ? response.json() : undefined).then((body) => body === undefined ? true : Boolean(body?.sign_in_ready)).catch(() => true);
  // The readable hint is the fast path of an ordinary load. A load that came back from
  // a sign-in attempt is read even without it: the hint can be missing or unreadable
  // while /api/auth/me is the one place that knows the session arrived.
  if (hasSessionHint() || pageLoadAttempt().returned) {
    try {
      const response = await fetch("/api/auth/me", { credentials: "same-origin", headers: { accept: "application/json" }, cache: "no-store" });
      const body: unknown = response.ok ? await response.json().catch(() => null) : null;
      const signedIn = accountOf(body);
      if (signedIn) {
        // The sign-in did complete: answer the attempt marker here, before any render
        // can fall back to the "Sign-in did not complete" note, and show the account.
        accountIsSignedIn();
        publish({ status: "signed-in", ...signedIn });
        return;
      }
      const denied = response.status === 401
        || (body !== null && typeof body === "object" && (body as Record<string, unknown>).signedIn === false);
      if (denied) clearSessionHint();
    } catch { /* read as signed out */ }
  }
  clearSignInAttempt();
  publish({ status: "signed-out", signInReady: await readiness });
}

/** The account as last read (loading until the first read ends). */
export function accountNow(): Account {
  return current;
}

/** Reads the account again (after a sign-in or sign-out elsewhere on the page). */
export function refreshAccount(): Promise<void> {
  pending ??= readAccount().finally(() => { pending = null; });
  return pending;
}

/** Ends the session: the Worker clears its cookies, the header shows Sign in again at once. The fetch marker keeps the JSON answer — this is a button that fetches, never a bare link to the API. */
export async function signOut(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin", headers: { "x-requested-with": "fetch" } }).then((response) => response.body?.cancel()).catch(() => undefined);
  clearSessionHint();
  publish({ status: "signed-out", signInReady: true });
}

/** The visitor's account, read once per page load and shared by every caller (the header, the phone menu, a paywall). */
export function useAccount(): Account {
  const account = useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => current,
    () => ({ status: "loading" }) as Account,
  );
  useEffect(() => {
    if (current.status === "loading") void refreshAccount();
    const restored = (event: PageTransitionEvent) => { if (event.persisted) void refreshAccount(); };
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, []);
  return account;
}

export type AccountAreaLabels = {
  signIn: string;
  comingSoon: string;
  signOut: string;
  manage: string;
  upgrade: string;
  /** The menu button's accessible name, e.g. "Account". */
  account: string;
  /** The plan line, e.g. (plan) => `Plan: ${plan}`; the plan id is mapped to its name by planName. */
  plan: (planName: string) => string;
  /** Shown when a visitor comes back without finishing Google sign-in (cancel, expired link, failure). */
  signInNote: string;
};

const ENGLISH: AccountAreaLabels = {
  signIn: "Sign in", comingSoon: "Sign-in coming soon", signOut: "Sign out", manage: "Manage subscription", upgrade: "Upgrade",
  account: "Account", plan: (name) => `Plan: ${name}`,
  signInNote: "Sign-in did not complete. Please try signing in again.",
};

/** Plain-English note per failure stage the callback reports via ?signin=failed&stage=… . */
const STAGE_NOTES: Record<string, string> = {
  login_denied: "Google sign-in was declined or the request expired. Please tap Sign in again and choose Allow when Google asks.",
  login_unverified: "We could not verify your Google account. Please try signing in again.",
  login_unavailable: "Sign-in is temporarily unavailable. Please try again in a moment.",
  invalid_callback: "Your sign-in link expired or was opened in another browser. Please tap Sign in again.",
};

const ATTEMPT_KEY = "shipsite-signin-attempt";

function markSignInAttempt(): void {
  try { sessionStorage.setItem(ATTEMPT_KEY, String(Date.now())); } catch { /* no storage */ }
}

/** The attempt is answered (read as signed in, or read as signed out): no later read replays it. */
function clearSignInAttempt(): void {
  try { sessionStorage.removeItem(ATTEMPT_KEY); } catch { /* no storage */ }
}

type SignInFailure = { show: boolean; note: string | null };

const NO_FAILURE: SignInFailure = { show: false, note: null };

/**
 * What this page load already knows about a sign-in attempt, read once: the marker
 * the visitor's tap left in sessionStorage (present whether the sign-in finished or
 * not), or the ?signin=failed&stage=… a failed callback put in the URL, whose stage
 * STAGE_NOTES turns into words. A load that carries it is read against
 * /api/auth/me even when the readable hint cookie is missing, because only that
 * answer says whether the sign-in actually succeeded.
 */
type PageLoadAttempt = { returned: boolean; failure: SignInFailure };

let attemptRead: PageLoadAttempt | null = null;
/** The account read of this page load came back signed in. */
let signInSucceeded = false;

function pageLoadAttempt(): PageLoadAttempt {
  if (typeof window === "undefined") return { returned: false, failure: NO_FAILURE };
  if (attemptRead) return attemptRead;
  let returned = false;
  let failure: SignInFailure = NO_FAILURE;
  try {
    const q = new URLSearchParams(window.location.search);
    if (q.get("signin") === "failed") {
      returned = true;
      const stage = q.get("stage");
      failure = { show: true, note: stage && STAGE_NOTES[stage] ? STAGE_NOTES[stage] : null };
    }
  } catch { /* no location */ }
  try {
    const at = Number(sessionStorage.getItem(ATTEMPT_KEY) || 0);
    if (at && Date.now() - at < 600000) {
      returned = true;
      if (!failure.show) failure = { show: true, note: null };
    }
  } catch { /* no storage */ }
  attemptRead = { returned, failure };
  return attemptRead;
}

/** The read came back signed in: consume the attempt, so no later render falls back to the failure note. */
function accountIsSignedIn(): void {
  signInSucceeded = true;
  clearSignInAttempt();
  if (attemptRead) attemptRead.failure = NO_FAILURE;
}

/** The client's read, cached: the store below asks repeatedly, and the marker is consumed once. */
function clientSignInFailure(): SignInFailure {
  if (typeof window === "undefined") return NO_FAILURE;
  const attempt = pageLoadAttempt();
  return signInSucceeded ? NO_FAILURE : attempt.failure;
}
/** The server's half of the note: no words, identical on both sides, so nothing mismatches. */
const serverSignInFailure = (): SignInFailure => NO_FAILURE;
const subscribeNothing = () => () => {};

export type AccountAreaProps = {
  /** "menu" (the header: a button opening a small menu) or "list" (the phone menu: every item in a column). */
  layout?: "menu" | "list";
  labels?: Partial<AccountAreaLabels>;
  /** The plan's name for its id (the pricing contract's tier names); "free" → "Free" when absent. */
  planName?: (planId: string) => string;
  pricingHref?: string;
  portalHref?: string;
  className?: string;
};

const look: Record<string, CSSProperties> = {
  area: { position: "relative", display: "inline-flex", alignItems: "center", marginInlineStart: "auto" },
  list: { display: "grid", gap: "8px", width: "100%" },
  signIn: { display: "inline-flex", alignItems: "center", minHeight: "40px", padding: "8px 16px", border: "1px solid var(--accent, currentColor)", borderRadius: "var(--radius-control, 10px)", background: "var(--accent, transparent)", color: "var(--on-accent, inherit)", font: "inherit", fontWeight: 600, textDecoration: "none", whiteSpace: "nowrap", cursor: "pointer" },
  signInList: { justifyContent: "center", width: "100%", minHeight: "48px", padding: "12px 20px", fontSize: "1rem", lineHeight: "1.2" },
  disabled: { opacity: 0.6, cursor: "not-allowed" },
  trigger: { display: "inline-flex", alignItems: "center", gap: "8px", minHeight: "40px", padding: "4px 10px 4px 4px", border: "1px solid var(--line, rgba(127, 127, 127, 0.35))", borderRadius: "999px", background: "transparent", color: "var(--text, inherit)", font: "inherit", cursor: "pointer", maxWidth: "220px" },
  avatar: { flex: "0 0 auto", display: "inline-grid", placeItems: "center", width: "32px", height: "32px", borderRadius: "999px", overflow: "hidden", background: "var(--accent, CanvasText)", color: "var(--on-accent, Canvas)", fontWeight: 700, fontSize: "0.875rem" },
  name: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  menu: { position: "absolute", insetInlineEnd: 0, top: "calc(100% + 8px)", zIndex: 50, display: "grid", gap: "2px", minWidth: "220px", padding: "8px", background: "var(--surface, Canvas)", color: "var(--text, CanvasText)", border: "1px solid var(--line, rgba(127, 127, 127, 0.35))", borderRadius: "var(--radius, 12px)", boxShadow: "0 12px 32px rgba(0, 0, 0, 0.16)" },
  meta: { margin: 0, padding: "6px 10px", fontSize: "0.875rem", color: "var(--text-muted, inherit)", overflowWrap: "anywhere" },
  note: { margin: 0, padding: "8px 10px", fontSize: "0.875rem", lineHeight: 1.4, color: "var(--text-muted, inherit)" },
  /** The same line with no words in it: the server's half of the sign-in note. */
  noteBlank: { margin: 0, padding: 0, fontSize: "0.875rem", lineHeight: 1.4, color: "var(--text-muted, inherit)" },
  item: { display: "block", width: "100%", padding: "10px", border: "none", borderRadius: "var(--radius-control, 8px)", background: "transparent", color: "var(--text, inherit)", font: "inherit", textAlign: "start", textDecoration: "none", cursor: "pointer" },
};

/** The name a signed-in visitor is shown by: their name, else their email before the @. */
export function displayName(user: AccountUser): string {
  return (user.name?.trim() || user.email.split("@")[0] || user.email).slice(0, 40);
}

function Avatar({ user }: { user: AccountUser }) {
  const [broken, setBroken] = useState(false);
  return (
    <span aria-hidden="true" style={look.avatar}>
      {user.picture && !broken
        ? <img src={user.picture} alt="" width={32} height={32} referrerPolicy="no-referrer" onError={() => setBroken(true)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : displayName(user).charAt(0).toUpperCase()}
    </span>
  );
}

/** The header's account area: Sign in, then the avatar and the account menu, from the visitor's account. */
export function AccountArea(props: AccountAreaProps) {
  return <AccountAreaView {...props} account={useAccount()} />;
}

/** The account area for a given account (what AccountArea renders; a page that already holds the account may use it). */
export function AccountAreaView({ account, layout = "menu", labels, planName, pricingHref = "/pricing/", portalHref = "/api/pay/portal", className }: AccountAreaProps & { account: Account }) {
  const words = { ...ENGLISH, ...labels };
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement | null>(null);
  // Read the failure the page load's URL already names during the render itself,
  // not only in an effect, so the visitor never sees the generic line first when
  // the callback told the page which stage failed. The store reads it in the
  // hydration render and again straight after (the server's snapshot stays
  // wordless, so nothing mismatches): the first paint carries the real reason.
  const urlFailure = useSyncExternalStore(subscribeNothing, clientSignInFailure, serverSignInFailure);
  const [restoredFailure, setRestoredFailure] = useState<SignInFailure | null>(null);
  const failure = restoredFailure ?? urlFailure;
  const showSignInNote = failure.show;
  const stageNote = failure.note;
  useEffect(() => {
    // A visitor who tapped Sign in and came back without a session lands here:
    // say the sign-in did not complete and how to try again — never that no
    // account was needed, which would read as if it succeeded. A failed callback
    // adds ?signin=failed&stage=…: the words are already read above, so only the
    // marker leaves the address bar here; a Back out of the bfcache reads afresh.
    const strip = () => {
      try {
        const q = new URLSearchParams(window.location.search);
        if (q.get("signin") === "failed") {
          q.delete("signin"); q.delete("stage");
          const rest = q.toString();
          history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
        }
      } catch { /* no location */ }
    };
    strip();
    const restored = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      attemptRead = null;
      const next = clientSignInFailure();
      setRestoredFailure(next.show ? next : null);
      strip();
    };
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, []);
  const startSignIn = useCallback((event: { preventDefault(): void }) => {
    // Read the return path at tap time (not from a state set after hydration) so
    // the first tap always navigates, even before any re-render.
    event.preventDefault();
    markSignInAttempt();
    window.location.assign(`/api/auth/google/start?returnTo=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`);
  }, []);
  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", escape); };
  }, [open]);
  const leave = useCallback(() => { setOpen(false); void signOut(); }, []);

  if (account.status !== "signed-in") {
    const ready = account.status === "signed-out" && account.signInReady;
    return (
      <div ref={root} className={className} data-shipsite-account="signed-out" style={layout === "list" ? look.list : look.area}>
        {account.status === "loading" || ready
          ? <a href="/api/auth/google/start" data-shipsite-google-login="true" onClick={startSignIn} style={layout === "list" ? { ...look.signIn, ...look.signInList } : look.signIn}>{words.signIn}</a>
          : <button type="button" disabled data-shipsite-google-login="true" style={{ ...look.signIn, ...(layout === "list" ? look.signInList : {}), ...look.disabled }}>{words.comingSoon}</button>}
        {/* The note waits for the account read: a load that came back from a successful
            sign-in is answered by /api/auth/me first, so this line never flashes. */}
        {showSignInNote && account.status !== "loading" ? <p role="status" style={look.note}>{stageNote ?? words.signInNote}</p> : null}
      </div>
    );
  }

  const { user, plan, subscription } = account;
  const shownPlan = planName?.(plan) ?? (plan === "free" ? "Free" : plan.charAt(0).toUpperCase() + plan.slice(1));
  const items = (
    <>
      <p style={look.meta}>{user.email}<br />{words.plan(shownPlan)}</p>
      {subscription
        ? <a href={portalHref} data-shipsite-billing-portal="true" style={look.item}>{words.manage}</a>
        : plan === "free" ? <a href={pricingHref} style={look.item}>{words.upgrade}</a> : null}
      <button type="button" data-shipsite-sign-out="true" onClick={leave} style={look.item}>{words.signOut}</button>
    </>
  );
  if (layout === "list") {
    return (
      <div ref={root} className={className} data-shipsite-account="signed-in" style={look.list}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}><Avatar user={user} /><span style={look.name}>{displayName(user)}</span></span>
        {items}
      </div>
    );
  }
  return (
    <div ref={root} className={className} data-shipsite-account="signed-in" style={look.area}>
      <button type="button" aria-expanded={open} aria-controls={menuId} aria-label={`${words.account}: ${displayName(user)}`} onClick={() => setOpen((was) => !was)} style={look.trigger}>
        <Avatar user={user} />
        <span style={look.name}>{displayName(user)}</span>
      </button>
      {open ? <div id={menuId} style={look.menu}>{items}</div> : null}
    </div>
  );
}
