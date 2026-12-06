# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-06 · Maker chose build: Use the existing functional tool at / as the single verified-image-export surface; bind the frozen spec's real source/target/minimum/maximum/unit/width/height/a — why: The live preview exposes only SECTION#tool[data-capability=check-image], while the frozen tool spec declares verified-image-export. Manual PNG export and standard real-use passed, and the engineer says samples passed locally, so trace the r (from run_578f7619-835-infra-qa)
- 2026-12-05 · Maker chose build: On /, choosing a file enables the start button synchronously (well under the run's 0.9 s wait, aim ≤100 ms) even for a ~6 MB image: the file-change handler must — why: Layer check: the QA verdict's "#minimum selector matches nothing" is contradicted by the live preview — my browser check on the current version found input#minimum and input#maximum present, labeled "Minimum"/"Maximum", enabled and visible (from run_9a046493-783-infra-qa)
- 2026-12-05 · Maker chose build: Patch the existing home tool, not the plan or platform checks. Put id="minimum" on the real editable labeled field and check remaining spec inputs against their — why: The approved PRD and D01/D13–D17 already specify the right free, browser-local workflow. On the QA preview the existing sample loaded a real photo and rendered a blob download link for Original, but its button has no example marker and the (from run_291b18bc-635-infra-qa)

## Open issues
- 2026-12-06 · QA keeps finding: route-1:jtbd-e2e-failed:file-transform:check-image:sample:pad-png:acceptance_failed:check-image:pad-png: contains: expected output to include 1 × 1; saw: Within range10,000 bytes · 64 × 48 px · PNG Mini — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_f7892fcb-5ba)
- 2026-12-06 · QA keeps finding: site-outcome:payment-webhook: POST /api/pay/webhook answered 404; the site sells, and its Worker takes the provider's webhook there (verify the signature with the endpoint's signing secret (STRIPE_WEBHO — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_2123f036-a4b-infra-qa)
- 2026-12-06 · QA keeps finding: site-outcome:checkout-plan-limits: GET /api/pay/plan answered HTTP 404 to a signed-out visitor; it answers every caller as JSON: {"paid", "plan", "limits": {…}} — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_2123f036-a4b-infra-qa)
- 2026-12-05 · The start button must enable synchronously on file selection; decode/preview/measurement must never run on the file-change path before enablement. A ~6 MB upload kept it disabled through the run's 0.9 s wait (real-use-ru — why: The platform real-use script times its steps; any handler that decodes a large image before enabling the button fails the run even though a hand visitor would eventually get through. QA's claim that "#minimum matches nothing" was stale — the live DOM had input (from run_9a046493-783-infra-qa)

## Lessons
- 2026-12-06 · This runner cannot reach github.com over HTTPS/443 (TLS to github.com is dropped; api.github.com and ssh.github.com still answer). To push the site's branches: origin stays ssh://git@ssh.github.com:443/chaipeng19940310/i — why: run_build_check failed twice ("could not be pushed … Failed to connect to github.com port 443"); the tree had already passed the full check, so only the push transport was broken. Deploy keys authenticate per-repository, so this grants nothing on the owner's o (from run_5406d96a-d63)
- 2026-12-05 · To verify event beacons in a browser test, patch navigator.sendBeacon/fetch in a Playwright addInitScript (request.postData() is null for sendBeacon). Working harness: .cache/proof-events.mjs against `npx wrangler dev -- — why: Two proof rounds were spent on a Blob-constructor patch that never fired and on postData() that returned null for beacons; the sendBeacon patch captured every body first try. (from run_30e7050d-b12)
- 2026-12-05 · The event instrumentation is contract-frozen text: installShipsiteFunnel is copied VERBATIM from .shipsite/plan/owner-accounts.md (lines 111-191, selling-funnel.v1), and POST /api/_site/events must refuse purchase, refun — why: This run's first version invented a delegate (moment fallback "wait", offer_id "starter", sfr=tool, no hidden/opacity checks) and accepted checkout_started; the plan's text is what QA judges with and run_qa_checks posts checkout_completed expecting the 400. Fi (from run_30e7050d-b12)
- 2026-12-05 · Every Worker route that writes D1 must call the lazy ensureStore() bootstrap in backend/api.mjs first (idempotent CREATE TABLE IF NOT EXISTS copied verbatim from migrations/): QA's tool smoke runs the Worker on a scratch — why: run_c36ed909 quick_check: the new /api/_site/events answered 500 D1_ERROR no such table: rate_windows on the smoke environment even though migrations 0001/0002 were applied to preview and production remote D1; fixed by the once-per-isolate ensureStore(). (from run_0aa2eb03-bb1)
