# 0010 — Platform adapter packs

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking)

## Context

`VA-JOIN-20` (v1) asks that a fix for a meeting platform's changed web page reach users without a full release. Browser automation of Meet, Zoom and Teams breaks whenever their pages change ([Vibeconferencing inventory §3](../research/vibe-conferencing-feature-inventory.md#3-ux-observations-strengths-gaps), selector packs planned upstream as #947). Shipping updatable code into a service that holds the operator's platform accounts is a supply-chain risk, so the update format matters.

## Options considered

1. **Full releases only.** Safe and simple; a platform change breaks agents until the next release and the user updates.
2. **Declarative packs.** Each adapter splits into fixed code (the join flow, the event model) and a data file of selectors, text patterns and timeouts per platform. Updates replace only the data, signed by the project.
3. **Hot-loaded adapter code.** Ship whole adapter scripts as updates. Fixes anything, but is remote code execution by design.

## Decision

Option 2. An adapter pack is a versioned JSON document per platform (selectors, text patterns per UI language, timeouts, feature flags), validated against a schema, signed with the project's release key, and loaded by the matching adapter code version (`requiresAdapter` range). Packs never contain executable code. Updates are fetched only when automatic updates are on and the deployment is not in zero-egress mode; operators can pin a version, roll back to the previous pack, or import a pack file by hand. A pack that fails its schema, signature or the adapter's self-check on load is rejected and the previous pack stays in use.

## Consequences

- Changes that need new code (a new join step) still need a release; data-only changes (renamed buttons, moved menus) do not.
- The project needs a pack signing key and a publishing channel; until they exist, packs ship inside releases only.
- The pack schema becomes a contract in the meeting join spec.
- Note (2026-11-28, [decision 0016](0016-platform-order-and-attach-modes.md)): after Q-8 some v1 adapters (Discord, WhatsApp Business, Telegram) use platform APIs instead of a browser. Their packs carry only timeouts and flags; protocol changes need a release. Telephony adapters (phone, SIP, later) have no selectors either; dial plans stay operator settings, never pack data.
