/* The site's own stylesheet: the design's recipe (palette, type steps, radius,
   motion) and every look painted from it. The page's geometry is the platform's
   layout kit (app/frame.css); this file only decides how things look.

   The subject: a file that must weigh an exact number of kilobytes before a form
   will take it. So the ground is a deep pool green (the pond the lilies sit on),
   the type is a plain grotesque, and the one bright object is the docket the
   tool prints: cream paper with the measured numbers on it and a rubber stamp
   that says whether the file hit the target. */
export const recipeStyles = /* css */ `
:root{
  /* The design's palette, once. */
  --ground:#07282C;
  --surface:#0E3A3E;
  --surface-alt:#144A4E;
  --text:#F2EDE0;
  --text-muted:#A8C4BD;
  --accent:#E7B44A;
  --on-accent:#10241F;
  --line:#7EA39C;
  --line-strong:#A9C6BF;
  --paper:#F5EFDF;
  --paper-ink:#14282A;
  --paper-line:#B9AE93;
  --pass:#1F5A46;
  --fail:#8A2E22;

  /* Names the kit's components read (Paywall, AccountArea, Layout). */
  --background:var(--ground);
  --foreground:var(--text);
  --muted:var(--text-muted);

  --radius:10px;
  --radius-control:8px;

  --font-heading:"Chivo","Helvetica Neue",Arial,system-ui,sans-serif;
  --font-body:"IBM Plex Sans","Helvetica Neue",Arial,system-ui,sans-serif;

  /* The type scale as literal steps: five sizes, no clamps. */
  --step-h1:40px;
  --step-h2:26px;
  --step-h3:19px;
  --step-lead:19px;
  --step-body:17px;
  --step-small:14px;

  --space-1:8px; --space-2:12px; --space-3:16px; --space-4:24px; --space-5:32px;
  --space-6:48px; --space-7:64px;

  --motion-fast:120ms;
  --motion-slow:320ms;
  --ease:cubic-bezier(.2,.7,.3,1);
}

@media (max-width:640px){
  :root{ --step-h1:28px; --step-h2:22px; --step-h3:18px; --step-lead:17px; --step-body:16px; }
}

html{ background:var(--ground); }
body{
  background:var(--ground);
  color:var(--text);
  font-family:var(--font-body);
  font-size:var(--step-body);
  line-height:1.55;
  -webkit-font-smoothing:antialiased;
  text-rendering:optimizeLegibility;
}
::selection{ background:var(--accent); color:var(--on-accent); }

h1,h2,h3,h4{
  font-family:var(--font-heading);
  font-weight:700;
  letter-spacing:-0.01em;
  line-height:1.15;
  margin:0;
  text-wrap:balance;
}
h1{ font-size:var(--step-h1); }
h2{ font-size:var(--step-h2); }
h3{ font-size:var(--step-h3); line-height:1.3; }
p{ margin:0; text-wrap:pretty; }
a{ color:inherit; }
a:focus-visible,button:focus-visible,summary:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{
  outline:3px solid var(--accent);
  outline-offset:2px;
  border-radius:4px;
}
strong{ font-weight:600; }
img{ max-width:100%; height:auto; }

/* ---------- the shell ---------- */

.iis-skip{
  position:absolute; left:-9999px; top:0; z-index:60;
  background:var(--accent); color:var(--on-accent);
  padding:12px 18px; border-radius:0 0 var(--radius-control) 0; font-weight:600;
}
.iis-skip:focus{ left:0; }

.iis-header{
  position:relative;
  background:var(--ground);
}
.iis-header-row{
  max-width:1200px; margin:0 auto;
  padding:14px 24px;
  display:flex; align-items:center; gap:20px;
}
.iis-brand{
  display:inline-flex; align-items:center; gap:10px;
  text-decoration:none; font-family:var(--font-heading); font-weight:700;
  font-size:18px; color:var(--text); white-space:nowrap;
}
.iis-brand-mark{
  width:28px; height:28px; flex:none; border-radius:7px;
  background:var(--paper); color:var(--paper-ink);
  display:grid; place-items:center;
  font-size:13px; font-weight:700; letter-spacing:-0.03em;
}
.iis-cluster{ display:flex; align-items:center; gap:6px; margin-left:auto; }
.iis-nav{ display:flex; align-items:center; gap:4px; }
.iis-nav a{
  display:inline-flex; align-items:center; min-height:44px; padding:0 12px;
  color:var(--text); text-decoration:none; font-size:15px; border-radius:var(--radius-control);
  border-bottom:2px solid transparent;
}
.iis-nav a:hover{ background:var(--surface); border-bottom-color:var(--accent); }
.iis-nav a[aria-current="page"]{ color:var(--accent); border-bottom-color:var(--accent); }
.iis-header-actions{ display:flex; align-items:center; gap:10px; }
.iis-menu{ position:relative; display:none; }
.iis-menu > summary{
  list-style:none; cursor:pointer;
  width:44px; height:44px; display:grid; place-items:center;
  border:2px solid var(--line-strong); border-radius:var(--radius-control);
  color:var(--text);
}
.iis-menu > summary:focus-visible{ outline:3px solid var(--accent); outline-offset:2px; }
.iis-menu > summary::-webkit-details-marker{ display:none; }
.iis-menu > summary:hover{ background:var(--surface); }
.iis-menu[open] > summary{ background:var(--surface); border-color:var(--accent); }
.iis-drawer{
  position:absolute; right:0; top:calc(100% + 8px); z-index:50;
  min-width:240px; max-width:calc(100vw - 32px); padding:10px;
  background:var(--surface);
  border-radius:var(--radius); box-shadow:0 18px 40px rgba(0,0,0,.4);
  display:grid; gap:2px;
}
.iis-drawer a{
  display:flex; align-items:center; min-height:44px; padding:0 12px;
  text-decoration:none; color:var(--text); border-radius:var(--radius-control);
}
.iis-drawer a:hover,.iis-drawer a[aria-current="page"]{ background:var(--surface-alt); }

.iis-cta{
  display:inline-flex; align-items:center; justify-content:center; gap:8px;
  min-height:44px; padding:0 18px;
  background:var(--accent); color:var(--on-accent);
  font-family:var(--font-heading); font-weight:700; font-size:15px;
  border:0; border-radius:var(--radius-control); text-decoration:none;
  cursor:pointer;
  transition:background var(--motion-fast) var(--ease), transform var(--motion-fast) var(--ease);
}
.iis-cta:hover{ background:#F2C666; }
.iis-cta:active{ background:#D19F35; transform:translateY(1px); }

.iis-ghost{
  display:inline-flex; align-items:center; justify-content:center; gap:8px;
  min-height:44px; padding:0 16px;
  background:transparent; color:var(--text);
  border:2px solid var(--line); border-radius:var(--radius-control);
  font-family:var(--font-body); font-weight:600; font-size:15px;
  text-decoration:none; cursor:pointer;
  transition:background var(--motion-fast) var(--ease), border-color var(--motion-fast) var(--ease);
}
.iis-ghost:hover{ background:var(--surface-alt); border-color:var(--line-strong); }
.iis-ghost:active{ background:var(--surface); }

.iis-link{ color:var(--accent); text-decoration:underline; text-underline-offset:3px; }
.iis-link:hover{ color:#F2C666; }

@media (max-width:820px){
  .iis-nav{ display:none; }
  .iis-menu{ display:block; }
  .iis-header-row{ padding:10px 16px; gap:12px; }
  .iis-brand{ font-size:16px; }
  .iis-header-cta-short{ display:none; }
}

/* ---------- the first screen ---------- */

.iis-hero{ padding:32px 0 0; }
.iis-hero-in{
  max-width:1200px; margin:0 auto; padding:0 24px;
  display:grid; gap:24px;
}
.iis-hero h1{ max-width:34ch; }
.iis-hero-lead{
  max-width:64ch; color:var(--text-muted); font-size:var(--step-lead); line-height:1.5;
}

/* ---------- the tool ---------- */

.iis-tool{
  background:var(--surface);
  border-radius:var(--radius);
  padding:20px;
  display:grid; gap:20px;
}
.iis-tool-grid{ display:grid; grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr); gap:20px; align-items:start; }
.iis-file{ display:grid; gap:8px; }
.iis-drop{
  border:2px dashed var(--line);
  border-radius:var(--radius-control);
  background:var(--surface-alt);
  padding:20px;
  display:grid; gap:12px; justify-items:start;
  transition:border-color var(--motion-fast) var(--ease), background var(--motion-fast) var(--ease);
}
.iis-drop[data-state="over"]{ border-color:var(--accent); background:#1A5559; border-style:solid; }
.iis-drop-title{ font-family:var(--font-heading); font-weight:700; font-size:18px; }
.iis-drop-hint{ color:var(--text-muted); font-size:var(--step-small); }
.iis-file-picked{
  display:flex; align-items:center; gap:12px; flex-wrap:wrap;
  padding:2px 0;
}
.iis-file-name{ font-weight:600; overflow-wrap:anywhere; }
.iis-file-meta{ color:var(--text-muted); font-size:var(--step-small); font-variant-numeric:tabular-nums; }

.iis-fields{ display:grid; gap:12px; grid-template-columns:minmax(0,1fr) 96px; }
.iis-field{ display:grid; gap:6px; }
.iis-field > span{ font-size:var(--step-small); font-weight:600; color:var(--text); }
.iis-input{
  width:100%; min-height:44px; padding:0 12px;
  background:var(--ground); color:var(--text);
  border:2px solid var(--line); border-radius:var(--radius-control);
  font:inherit; font-size:16px; font-variant-numeric:tabular-nums;
}
.iis-input:hover{ border-color:var(--line-strong); }
.iis-input:focus{ border-color:var(--accent); outline:3px solid rgba(231,180,74,.35); outline-offset:1px; }
.iis-input[aria-invalid="true"]{ border-color:#E08B7D; }
select.iis-input{ appearance:none; padding-right:32px;
  background-image:linear-gradient(45deg,transparent 50%,var(--text) 50%),linear-gradient(135deg,var(--text) 50%,transparent 50%);
  background-position:calc(100% - 16px) 20px,calc(100% - 11px) 20px;
  background-size:5px 5px,5px 5px; background-repeat:no-repeat;
}
.iis-presets{ display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
.iis-preset{
  display:inline-flex; align-items:center; min-height:36px; padding:0 12px;
  background:var(--ground); color:var(--text);
  border:2px solid var(--line); border-radius:999px;
  font:inherit; font-size:14px; font-weight:600; cursor:pointer;
  transition:background var(--motion-fast) var(--ease), border-color var(--motion-fast) var(--ease);
}
.iis-preset:hover{ background:var(--surface-alt); border-color:var(--line-strong); }
.iis-preset[aria-pressed="true"]{ background:var(--accent); border-color:var(--accent); color:var(--on-accent); }
.iis-preset-label{ color:var(--text-muted); font-size:var(--step-small); }

.iis-pixels{ display:grid; gap:10px; padding-top:4px; }
.iis-pixels-head{
  display:inline-flex; align-items:center; gap:10px; width:fit-content;
  min-height:44px; padding:6px 16px; cursor:pointer; list-style:none;
  background:var(--surface-alt); color:var(--text);
  border:2px solid var(--line); border-radius:999px;
  font-size:var(--step-small); font-weight:600;
}
.iis-pixels-head::-webkit-details-marker{ display:none; }
.iis-pixels-head::before{ content:"+"; font-size:15px; line-height:1; color:var(--accent); }
.iis-pixels[open] > .iis-pixels-head::before{ content:"\\2212"; }
.iis-pixels-head:hover{ border-color:var(--accent); }
.iis-pixels-head:focus-visible{ outline:3px solid var(--accent); outline-offset:2px; }
.iis-pixels-head strong{ font-size:var(--step-small); }
.iis-pixels-note{ color:var(--text-muted); font-size:var(--step-small); }
.iis-pixels .iis-fields{ grid-template-columns:minmax(0,1fr) minmax(0,1fr); }

.iis-primary{
  width:100%; min-height:52px; padding:0 20px;
  background:var(--accent); color:var(--on-accent);
  border:0; border-radius:var(--radius-control);
  font-family:var(--font-heading); font-size:17px; font-weight:700;
  cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:10px;
  transition:background var(--motion-fast) var(--ease), transform var(--motion-fast) var(--ease);
}
.iis-primary:hover{ background:#F2C666; }
.iis-primary:active{ background:#D19F35; transform:translateY(1px); }
.iis-primary[aria-disabled="true"]{ background:#B99249; color:#22302B; cursor:not-allowed; }
.iis-primary[aria-disabled="true"]:hover{ background:#B99249; }
.iis-primary[data-busy]{ background:#C79C42; color:#22302B; cursor:progress; }
.iis-action{
  display:inline-flex; align-items:center; justify-content:center;
  min-height:44px; padding:0 20px; width:fit-content;
  background:var(--surface); color:var(--text);
  border:2px solid var(--line-strong); border-radius:var(--radius-control);
  font-family:var(--font-heading); font-weight:700; font-size:16px; cursor:pointer;
  transition:background var(--motion-fast) var(--ease), border-color var(--motion-fast) var(--ease), color var(--motion-fast) var(--ease);
}
.iis-action:hover{ background:#1A5559; border-color:var(--accent); }
.iis-action:active{ background:#123F42; border-color:#F2C666; }
.iis-action:focus-visible{ outline:3px solid var(--accent); outline-offset:2px; }
.iis-hint{ color:var(--text-muted); font-size:var(--step-small); }
.iis-privacy{ display:flex; align-items:center; gap:8px; color:var(--text-muted); font-size:var(--step-small); }
.iis-privacy svg{ flex:none; }

.iis-error{
  display:flex; gap:10px; align-items:flex-start;
  padding:12px 14px; border-radius:var(--radius-control);
  background:#3A1714; color:#FFD9CF; border:2px solid #C2523F;
  font-size:15px;
}
.iis-progress{ display:grid; gap:8px; }
.iis-progress-track{ height:8px; border-radius:999px; background:var(--surface-alt); overflow:hidden; }
.iis-progress-bar{ height:100%; border-radius:999px; background:var(--accent); transition:width var(--motion-slow) var(--ease); }
.iis-progress-line{ display:flex; justify-content:space-between; gap:12px; font-size:var(--step-small); color:var(--text-muted); font-variant-numeric:tabular-nums; }

/* the result: a printed docket on cream paper, the one bright object */
.iis-docket{
  background:var(--paper); color:var(--paper-ink);
  border-radius:6px; padding:16px 18px 18px;
  display:grid; gap:12px;
  transform:rotate(-.4deg);
  max-width:100%; overflow:hidden;
}
.iis-docket[data-state="done"]{ animation:docket-in var(--motion-slow) var(--ease) both; }
@keyframes docket-in{ from{ opacity:0; transform:translateY(8px) rotate(-1.2deg); } to{ opacity:1; transform:translateY(0) rotate(-.4deg); } }
.iis-docket-top{ display:flex; align-items:center; justify-content:space-between; gap:10px; border-bottom:2px solid var(--paper-ink); padding-bottom:8px; }
.iis-docket-label{ font-family:var(--font-heading); font-weight:700; font-size:13px; }
.iis-docket-format{ font-weight:700; font-size:13px; }
.iis-docket-rows{ display:grid; gap:6px; margin:0; }
.iis-docket-row{ display:grid; grid-template-columns:minmax(0,1fr) auto; gap:12px; align-items:baseline; font-size:14px; }
.iis-docket-row dt{ color:#4A5A52; }
.iis-docket-row dd{ margin:0; font-weight:600; font-variant-numeric:tabular-nums; text-align:right; }
.iis-docket-row-total{ border-top:1px dashed var(--paper-line); padding-top:8px; font-size:15px; }
.iis-docket-row-total dd{ font-family:var(--font-heading); font-size:19px; }
.iis-docket-foot{ display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
.iis-stamp{
  display:inline-flex; align-items:center; gap:6px;
  padding:4px 10px; border:2px solid currentColor; border-radius:4px;
  font-family:var(--font-heading); font-weight:700; font-size:13px;
  letter-spacing:.04em;
  transform:rotate(-2.5deg);
}
.iis-stamp[data-verdict="met"]{ color:var(--pass); }
.iis-stamp[data-verdict="missed"]{ color:var(--fail); }
.iis-stamp[data-verdict="already"]{ color:var(--paper-ink); }
.iis-docket-note{ font-size:13px; color:#4A5A52; }
.iis-download{
  display:inline-flex; align-items:center; justify-content:center; gap:8px;
  min-height:48px; width:100%; padding:0 16px;
  background:var(--paper-ink); color:var(--paper);
  border:0; border-radius:var(--radius-control);
  font-family:var(--font-heading); font-weight:700; font-size:15px; text-decoration:none; cursor:pointer;
  transition:background var(--motion-fast) var(--ease);
}
.iis-download:hover{ background:#24403C; }
.iis-download:active{ background:#0B1A18; }

.iis-empty{
  border:2px dashed rgba(126,163,156,.45); border-radius:var(--radius-control);
  padding:24px 18px; color:var(--text-muted); font-size:var(--step-small);
  display:grid; gap:6px; align-content:center; min-height:100%;
}
.iis-empty strong{ color:var(--text); font-size:15px; }

.iis-batch{ display:grid; gap:8px; }
.iis-batch-row{ display:grid; grid-template-columns:minmax(0,1fr) auto auto; gap:10px; align-items:center; font-size:14px; padding:6px 0; }
.iis-batch-row + .iis-batch-row{ margin-top:6px; }
.iis-batch-name{ overflow-wrap:anywhere; }
.iis-batch-num{ font-variant-numeric:tabular-nums; text-align:right; }

/* ---------- sections ---------- */

.iis-wrap{ max-width:1200px; margin:0 auto; padding:0 24px; }
.iis-sec{ padding:48px 0; }
.iis-sec-alt{ background:var(--surface); }
.iis-sec-head{ display:grid; gap:10px; max-width:70ch; margin-bottom:24px; }
.iis-sec-head p{ color:var(--text-muted); font-size:var(--step-lead); line-height:1.5; }
.iis-prose{ max-width:70ch; display:grid; gap:16px; }
.iis-prose p{ color:var(--text); }
.iis-prose ul{ display:grid; gap:12px; padding-left:20px; margin:0; }
.iis-split{ display:grid; grid-template-columns:minmax(0,1fr) minmax(0,360px); gap:40px; align-items:start; }
.iis-steps{ display:grid; gap:20px; counter-reset:step; }
.iis-step{ display:grid; grid-template-columns:44px minmax(0,1fr); gap:16px; align-items:start; }
.iis-step-num{
  width:44px; height:44px; border-radius:50%;
  border:2px solid var(--line); color:var(--text);
  display:grid; place-items:center; font-family:var(--font-heading); font-weight:700;
}
.iis-step h3{ margin-bottom:6px; }
.iis-step p{ color:var(--text-muted); max-width:60ch; }

.iis-card-grid{ display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
.iis-card{
  background:var(--surface); border-radius:var(--radius); padding:20px;
  display:grid; gap:8px; align-content:start;
}
.iis-sec-alt .iis-card{ background:var(--surface-alt); }
.iis-card h3{ font-size:var(--step-lead); }
.iis-card p{ color:var(--text-muted); font-size:15px; }

.iis-table{ width:100%; border-collapse:collapse; font-size:15px; }
.iis-table th,.iis-table td{ text-align:left; padding:10px 12px; border-bottom:1px solid rgba(126,163,156,.35); }
.iis-table thead th{ font-family:var(--font-heading); font-size:13px; text-transform:uppercase; letter-spacing:.08em; color:var(--text-muted); }
.iis-table td:last-child,.iis-table th:last-child{ text-align:right; font-variant-numeric:tabular-nums; }

.iis-faq{ display:grid; gap:4px; }
.iis-faq details{ border-radius:var(--radius-control); background:var(--surface); }
.iis-sec-alt .iis-faq details{ background:var(--surface-alt); }
.iis-faq summary{
  cursor:pointer; list-style:none; padding:16px 18px; min-height:44px;
  display:flex; align-items:center; justify-content:space-between; gap:12px;
  font-family:var(--font-heading); font-weight:700; font-size:16px;
}
.iis-faq summary::-webkit-details-marker{ display:none; }
.iis-faq summary::after{ content:"+"; font-size:22px; line-height:1; color:var(--accent); }
.iis-faq details[open] summary::after{ content:"−"; }
.iis-faq .iis-faq-body{ padding:0 18px 18px; display:grid; gap:10px; color:var(--text-muted); max-width:70ch; }
.iis-faq .iis-faq-body a{ color:var(--accent); }

.iis-closing{ text-align:left; }
.iis-closing .iis-wrap{ display:grid; gap:16px; }
.iis-closing p{ color:var(--text-muted); max-width:60ch; }
.iis-closing .iis-cta{ width:fit-content; min-height:52px; font-size:17px; }

/* ---------- pricing ---------- */

.iis-price-grid{ display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:20px; align-items:start; }
.iis-plan{
  background:var(--surface); border-radius:var(--radius); padding:24px;
  display:grid; gap:16px; align-content:start;
}
.iis-plan[data-featured]{ background:var(--surface-alt); outline:2px solid var(--accent); }
.iis-plan-name{ display:flex; align-items:center; justify-content:space-between; gap:10px; }
.iis-plan-name h2{ font-size:22px; }
.iis-badge{ font-size:13px; font-weight:700; text-transform:uppercase; letter-spacing:.08em; background:var(--accent); color:var(--on-accent); padding:4px 8px; border-radius:4px; }
.iis-price{ display:flex; align-items:baseline; gap:8px; flex-wrap:wrap; }
.iis-price-big{ font-family:var(--font-heading); font-size:44px; font-weight:700; line-height:1; font-variant-numeric:tabular-nums; }
.iis-price-unit{ color:var(--text-muted); font-size:15px; }
.iis-price-terms{ color:var(--text-muted); font-size:var(--step-small); }
.iis-plan ul{ display:grid; gap:10px; padding-left:20px; margin:0; font-size:15px; }
.iis-plan .iis-cta{ width:100%; }
.iis-toggle{ display:inline-flex; gap:4px; padding:4px; background:var(--surface); border-radius:999px; }
.iis-toggle button{
  min-height:40px; padding:0 16px; border:0; background:transparent; color:var(--text);
  font:inherit; font-weight:600; font-size:15px; border-radius:999px; cursor:pointer;
}
.iis-toggle button[aria-pressed="true"]{ background:var(--accent); color:var(--on-accent); }
.iis-note{ color:var(--text-muted); font-size:var(--step-small); }

/* ---------- legal and contact ---------- */

.iis-page-hero{ padding:40px 0 8px; }
.iis-page-hero-in{ max-width:1200px; margin:0 auto; padding:0 24px; display:grid; gap:12px; }
.iis-page-hero h1{ max-width:26ch; }
.iis-page-hero p{ color:var(--text-muted); max-width:66ch; font-size:var(--step-lead); }
.iis-doc{ display:grid; grid-template-columns:minmax(0,1fr) 220px; gap:40px; align-items:start; }
.iis-doc-body{ display:grid; gap:32px; max-width:72ch; }
.iis-doc-sec{ display:grid; gap:10px; }
.iis-doc-sec h2{ font-size:var(--step-h2); }
.iis-doc-sec p,.iis-doc-sec li{ color:var(--text-muted); }
.iis-doc-sec ul{ display:grid; gap:10px; padding-left:20px; margin:0; }
.iis-doc-index{ position:sticky; top:20px; display:grid; gap:8px; font-size:14px; }
.iis-doc-index a{ color:var(--text-muted); text-decoration:none; padding:4px 0; }
.iis-doc-index a:hover{ color:var(--accent); }

.iis-form{ display:grid; gap:16px; max-width:560px; background:var(--surface); padding:24px; border-radius:var(--radius); }
.iis-form label{ display:grid; gap:6px; font-weight:600; font-size:15px; }
.iis-form textarea{ min-height:160px; padding:12px; resize:vertical; }
.iis-form input,.iis-form textarea{
  width:100%; background:var(--ground); color:var(--text);
  border:2px solid var(--line); border-radius:var(--radius-control); font:inherit; font-size:16px;
}
.iis-form input{ min-height:44px; padding:0 12px; }
.iis-status{ font-size:15px; color:var(--text-muted); }
.iis-status[data-ok="true"]{ color:#BCE3C8; }
.iis-status[data-ok="false"]{ color:#FFC9BC; }

/* ---------- footer ---------- */

.iis-footer{ background:var(--surface); margin-top:56px; padding:40px 0 28px; }
.iis-footer-cols{ display:grid; grid-template-columns:1.4fr repeat(3,minmax(0,1fr)); gap:32px; max-width:1200px; margin:0 auto; padding:0 24px; }
.iis-footer h2{ font-size:14px; color:var(--text); margin-bottom:10px; }
.iis-footer ul{ display:grid; gap:2px; list-style:none; padding:0; margin:0; }
.iis-footer a{ color:var(--text); text-decoration:none; font-size:15px; display:inline-block; padding:6px 0; }
.iis-footer a:hover{ color:var(--accent); text-decoration:underline; }
.iis-footer-brand{ display:grid; gap:10px; align-content:start; }
.iis-footer-brand p{ color:var(--text-muted); font-size:14px; max-width:34ch; }
.iis-footer-small{
  max-width:1200px; margin:28px auto 0; padding:0 24px;
  display:flex; gap:16px; flex-wrap:wrap; justify-content:space-between;
  color:var(--text-muted); font-size:13px;
}
.iis-footer-small a{ color:var(--text-muted); }

@media (max-width:900px){
  .iis-tool-grid{ grid-template-columns:minmax(0,1fr); }
  .iis-split,.iis-doc{ grid-template-columns:minmax(0,1fr); }
  .iis-doc-index{ position:static; }
  .iis-price-grid,.iis-card-grid{ grid-template-columns:minmax(0,1fr); }
  .iis-footer-cols{ grid-template-columns:repeat(2,minmax(0,1fr)); }
}
@media (max-width:640px){
  .iis-hero{ padding-top:20px; }
  .iis-hero-in,.iis-wrap,.iis-page-hero-in{ padding:0 16px; }
  .iis-tool{ padding:14px; }
  .iis-sec{ padding:36px 0; }
  .iis-fields{ grid-template-columns:minmax(0,1fr) 84px; }
  .iis-docket{ transform:none; }
  .iis-docket[data-state="done"]{ animation-name:docket-in-flat; }
  @keyframes docket-in-flat{ from{ opacity:0; transform:translateY(8px); } to{ opacity:1; transform:none; } }
}

/* ---------- the written pages: one system, applied evenly ---------- */

.iis-h1{ font-size:var(--step-h1); max-width:34ch; }
.iis-h2{ font-size:var(--step-h2); max-width:30ch; }
.iis-lead,
.iis-doc-lead{ color:var(--text-muted); font-size:var(--step-lead); line-height:1.5; max-width:62ch; }

.iis-doc-head{ padding:32px 0 16px; display:grid; gap:0; }
.iis-doc-head .iis-wrap{ display:grid; gap:16px; }
.iis-doc-title{ margin:0; }
.iis-guide-head,
.iis-about-head{ background:var(--surface); padding:40px 0 32px; }
.iis-guide-head .iis-wrap,
.iis-about-head .iis-wrap{ display:grid; gap:14px; }

.iis-block{ display:grid; gap:12px; align-content:start; }
.iis-items{ display:grid; gap:10px; padding-left:20px; margin:0; color:var(--text-muted); }
.iis-items li::marker{ color:var(--accent); }
.iis-figure{ display:grid; gap:10px; margin:0; }
.iis-figure img{ width:100%; max-width:100%; border-radius:var(--radius); display:block; }
.iis-figure figcaption{ color:var(--text-muted); font-size:var(--step-small); max-width:62ch; }
.iis-band{ background:var(--surface); padding:48px 0; }
.iis-band .iis-wrap{ display:grid; gap:20px; }
.iis-page-ctas{ display:flex; flex-wrap:wrap; gap:12px; align-items:center; }

.iis-secondary{
  display:inline-flex; align-items:center; justify-content:center; gap:8px;
  min-height:44px; padding:0 18px;
  background:transparent; color:var(--text); text-decoration:none;
  border:2px solid var(--line-strong); border-radius:var(--radius-control);
  font-family:var(--font-heading); font-weight:700; font-size:15px; cursor:pointer;
  transition:background var(--motion-fast) var(--ease), border-color var(--motion-fast) var(--ease);
}
.iis-secondary:hover{ background:var(--surface-alt); border-color:var(--accent); }
.iis-secondary:active{ background:var(--surface); }
.iis-cta-lg{ min-height:52px; font-size:17px; padding:0 22px; }
.iis-cta-quiet{
  display:inline-flex; align-items:center; min-height:44px;
  color:var(--accent); text-decoration:underline; text-underline-offset:4px;
  font-size:15px; font-weight:600;
}
.iis-cta-quiet:hover{ color:#F2C666; }
.iis-tool-line{ color:var(--text-muted); font-size:var(--step-small); max-width:66ch; }
.iis-hero-tool{ display:grid; gap:16px; }

/* fields the pages spell out themselves */
.iis-field-label{ font-size:var(--step-small); font-weight:600; color:var(--text); }
.iis-field-control{
  width:100%; min-height:44px; padding:0 12px;
  background:var(--ground); color:var(--text);
  border:2px solid var(--line); border-radius:var(--radius-control);
  font:inherit; font-size:16px;
}
.iis-field-control:hover{ border-color:var(--line-strong); }
.iis-field-pair{ display:grid; grid-template-columns:minmax(0,1fr) 96px; gap:12px; align-items:end; }
.iis-select{ appearance:none; padding-right:32px;
  background-image:linear-gradient(45deg,transparent 50%,var(--text) 50%),linear-gradient(135deg,var(--text) 50%,transparent 50%);
  background-position:calc(100% - 16px) 20px,calc(100% - 11px) 20px;
  background-size:5px 5px,5px 5px; background-repeat:no-repeat;
}

/* the header's Pro entry: the one filled pill in the bar */
.iis-header-pro{
  display:inline-flex; align-items:center; justify-content:center;
  min-height:40px; padding:0 14px;
  background:var(--accent); color:var(--on-accent);
  border-radius:999px; text-decoration:none;
  font-family:var(--font-heading); font-weight:700; font-size:14px;
  white-space:nowrap;
  transition:background var(--motion-fast) var(--ease);
}
.iis-header-pro:hover{ background:#F2C666; }
.iis-header-pro:active{ background:#D19F35; }
.iis-brand-name{ overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.iis-footer-col{ display:grid; gap:2px; align-content:start; }

/* ---------- pricing page ---------- */

.iis-plans{ display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:20px; align-items:start; }
.iis-plan .iis-plan-name{ font-size:22px; }
.iis-plan-free{ background:var(--surface); }
.iis-plan-pro{ background:var(--surface-alt); outline:2px solid var(--accent); outline-offset:-2px; }
.iis-plan-flag{
  width:fit-content; margin:0; padding:4px 10px; border-radius:999px;
  background:var(--accent); color:var(--on-accent);
  font-family:var(--font-heading); font-weight:700; font-size:13px;
}
.iis-plan-price{ display:flex; align-items:baseline; gap:10px; flex-wrap:wrap; margin:0; }
.iis-plan-price .iis-price{
  font-family:var(--font-heading); font-size:44px; font-weight:700; line-height:1;
  font-variant-numeric:tabular-nums; letter-spacing:-0.02em;
}
.iis-price-period{ color:var(--text-muted); font-size:15px; }
.iis-plan-note{ color:var(--text-muted); font-size:var(--step-small); margin:0; }
.iis-plan-list{ display:grid; gap:10px; padding-left:20px; margin:0; font-size:15px; }
.iis-plan-list li::marker{ color:var(--accent); }
.iis-plan-cta{ width:100%; }
.iis-plan-terms{ color:var(--text-muted); font-size:var(--step-small); margin:0; }
.iis-plan-terms .iis-link{ color:var(--accent); }
.iis-compare{ padding:48px 0; background:var(--surface); }
.iis-compare .iis-wrap{ display:grid; gap:20px; }
.iis-table-box{ overflow-x:auto; background:var(--ground); border-radius:var(--radius); padding:6px 18px; }
.iis-compare-table{ min-width:480px; }
.iis-compare-table th[scope=\"row\"]{ font-weight:600; }
.iis-compare-table td:last-child,
.iis-compare-table th:last-child{ width:22%; }

.iis-billing{
  display:flex; align-items:center; gap:4px; flex-wrap:wrap;
  width:fit-content; max-width:100%; padding:5px;
  background:var(--surface); border-radius:999px;
}
.iis-billing-btn{
  min-height:44px; padding:0 16px; border:0; border-radius:999px;
  background:transparent; color:var(--text);
  font:inherit; font-size:15px; font-weight:600; cursor:pointer;
  transition:background var(--motion-fast) var(--ease), color var(--motion-fast) var(--ease);
}
.iis-billing-btn:hover{ background:var(--surface-alt); }
.iis-billing-btn:active{ background:var(--line); color:var(--on-accent); }
.iis-billing-btn[aria-pressed=\"true\"]{ background:var(--accent); color:var(--on-accent); }
.iis-billing-btn[aria-pressed=\"true\"]:hover{ background:#F2C666; }
.iis-billing-save{ font-size:13px; font-weight:600; }
.iis-billing-now{ margin:0; padding:0 12px; color:var(--text-muted); font-size:var(--step-small); }

/* both price sets are in the HTML; the toggle decides which one is shown */
html:not([data-billing=\"annual\"]) [data-billing-price=\"annual\"],
html:not([data-billing=\"annual\"]) [data-billing-cta=\"annual\"]{ display:none; }
html[data-billing=\"annual\"] [data-billing-price=\"monthly\"],
html[data-billing=\"annual\"] [data-billing-cta=\"monthly\"]{ display:none; }

/* ---------- contact ---------- */

.iis-contact-grid{ display:grid; grid-template-columns:minmax(0,1fr) minmax(0,520px); gap:40px; align-items:start; }
.iis-contact-copy{ display:grid; gap:14px; align-content:start; }
.iis-contact-form{
  display:grid; gap:16px; background:var(--surface);
  padding:24px; border-radius:var(--radius);
}
.iis-contact-form .iis-field > span{ font-size:var(--step-small); font-weight:600; color:var(--text); }
.iis-textarea{ min-height:160px; padding:12px; line-height:1.5; resize:vertical; }
.iis-form-status{ font-size:15px; color:var(--text-muted); min-height:22px; margin:0; }
.iis-form-status[data-ok=\"true\"]{ color:#BCE3C8; }
.iis-form-status[data-ok=\"false\"]{ color:#FFC9BC; }

/* ---------- documents with a page index ---------- */

.iis-doc-grid{ display:grid; grid-template-columns:minmax(0,1fr) 220px; gap:44px; align-items:start; }
.iis-doc-grid .iis-doc-body{ max-width:68ch; }
.iis-doc-links{ display:grid; gap:4px; list-style:none; padding:0; margin:0; }
.iis-doc-links a{ color:var(--accent); text-underline-offset:3px; }
.iis-faq-item{ margin:0; }

@media (max-width:900px){
  .iis-contact-grid,
  .iis-doc-grid{ grid-template-columns:minmax(0,1fr); gap:28px; }
  .iis-plans{ grid-template-columns:minmax(0,1fr); }
  .iis-billing-now{ display:none; }
}
@media (max-width:640px){
  .iis-doc-head{ padding-top:22px; }
  .iis-guide-head,
  .iis-about-head{ padding:28px 0 24px; }
  .iis-plan-price .iis-price{ font-size:38px; }
  .iis-field-pair{ grid-template-columns:minmax(0,1fr) 84px; }
}

@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{ animation-duration:1ms !important; animation-delay:0ms !important; transition-duration:1ms !important; }
}

/* ---------- finish pass: type and control details ---------- */

.iis-table thead th{ text-transform:none; letter-spacing:0; font-size:14px; }
.iis-plan-flag{ text-transform:none; letter-spacing:0; }
.iis-doc-index a{ display:inline-block; min-height:24px; padding:5px 0; }
.iis-block > p,
.iis-block li > p,
.iis-items li,
.iis-steps li p,
.iis-doc-body p,
.iis-doc-body li{ max-width:78ch; }
.iis-drop{ background:transparent; }
.iis-band[id],
section[id]{ scroll-margin-top:96px; }
`;
