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
- 2026-12-05 · Maker chose build: On /, choosing a file enables the start button synchronously (well under the run's 0.9 s wait, aim ≤100 ms) even for a ~6 MB image: the file-change handler must — why: Layer check: the QA verdict's "#minimum selector matches nothing" is contradicted by the live preview — my browser check on the current version found input#minimum and input#maximum present, labeled "Minimum"/"Maximum", enabled and visible (from run_9a046493-783-infra-qa)
- 2026-12-05 · Maker chose build: Patch the existing home tool, not the plan or platform checks. Put id="minimum" on the real editable labeled field and check remaining spec inputs against their — why: The approved PRD and D01/D13–D17 already specify the right free, browser-local workflow. On the QA preview the existing sample loaded a real photo and rendered a blob download link for Original, but its button has no example marker and the (from run_291b18bc-635-infra-qa)

## Open issues
- 2026-12-05 · The start button must enable synchronously on file selection; decode/preview/measurement must never run on the file-change path before enablement. A ~6 MB upload kept it disabled through the run's 0.9 s wait (real-use-ru — why: The platform real-use script times its steps; any handler that decodes a large image before enabling the button fails the run even though a hand visitor would eventually get through. QA's claim that "#minimum matches nothing" was stale — the live DOM had input (from run_9a046493-783-infra-qa)

## Lessons
_(none yet)_
