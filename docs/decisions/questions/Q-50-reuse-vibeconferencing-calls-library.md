# Q-50: Reuse the vibeconf-app calling library

- **Status:** open
- **Needed by:** meeting join spec (platform adapter packs, [decision 0010](../0010-platform-adapter-packs.md))

## Question

The source repo ships `@vibeconferencing/calls`, an MIT library that joins Meet, Zoom, Teams, Slack, WhatsApp, Telegram and phone calls and exposes speak, hear, chat and share. May VoxAgent depend on it, vendor parts of it (for example provider selectors), or only read it as a reference?

## Default we proceed with

Reference only, as in [Q-18](Q-18-own-bot-or-vexa.md): we build our own bot and adapter packs and read the library for selector and flow knowledge. No dependency and no vendored code until the owner says otherwise.

## Context and links

- Found while rebasing the inventory on the source repo: [VC-71 and VC-72](../../research/vibe-conferencing-feature-inventory.md#1-summary-table).
- It is MIT (compatible with our GPL-3.0 code), but it is npm `alpha` (0.1.0-alpha.3), JavaScript with hand-written types, single maintainer, and its Playwright host has no share or recording. Its Meet selectors changed 22 times in four months, which is the churn [decision 0010](../0010-platform-adapter-packs.md) plans for.
- Unverified: how the library behaves outside the vibeconf-app Electron host; no code was run.
- Delta: [vibe-conferencing-delta.md](../../research/vibe-conferencing-delta.md).

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
