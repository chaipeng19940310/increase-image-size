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
- 2026-12-05 · Maker chose build: In components/native/PrivacyPage.tsx, remove the explicit .tsx suffixes from the three imports at lines 2–4, preserving the resolved modules, exports, and rende — why: The latest sandbox gate compiled the app but failed TypeScript on exactly three imports in one page component. The earlier local passes and GitHub/Cloudflare connectivity reports describe separate publishing attempts; they do not clear this [seen 2×] (from run_26c348ee-f01)

## Open issues
_(none yet)_

## Lessons
_(none yet)_
