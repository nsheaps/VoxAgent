# Docs and onboarding

How a new user gets from install to an agent in a call, and how they find answers when something breaks. IDs `VA-DOCS-*` from the [feature matrix](../feature-matrix.md#docs-docs-and-onboarding).

Vibeconferencing's docs are a strength: honest "known rough edges", draft labels and measured latency tables, a setup wizard since v0.8.70, and a planned doctor command ([VC §3][vc-gaps], [VC §1][vc-sum]). Vexa's docs are extensive but drift from the code in several recorded places (inconsistent defaults, tool counts, a Swagger auth scheme missing) ([VX §13][vx-gaps]). VoxAgent aims for Vibeconferencing's honesty with documentation generated from source where possible, so it cannot drift.

## MVP

### VA-DOCS-01 First-run setup wizard

- **What:** On first launch (native app or web UI) a wizard walks through: harness choice and setup (VA-AGENT-07), voice providers, OS permissions, analytics choice (VA-OBS-01), and a test call or self-test.
- **Why:** Parity: Vibeconferencing added a setup wizard to cut setup friction ([VC §2.11][vc-ui]).
- **User story:** As a new user, I go from install to a working agent in a few minutes without reading docs.
- **Acceptance sketch:** Each step can be skipped and revisited; the wizard ends with a passing self-test (VA-DEPLOY-12) or a clear list of what is missing. Time to first successful test call is measured in usability testing.
- **Edge cases:** Headless deployments (the web UI runs the wizard). Missing OS permissions on macOS (deep link to the right settings pane).
- **Privacy:** The analytics step is a required choice with "turn on" preselected and "keep it off" available; it states what is collected and where it goes, with links to the event catalogue (VA-OBS-04) and the privacy policy.

### VA-DOCS-02 Doctor

- **What:** One command and one UI page that check every dependency and permission (service running, harness connected, providers reachable, OS permissions, platform login) and say how to fix each failure.
- **Why:** Planned upstream (#213) ([VC §1][vc-sum]); Vexa's `make probe` checks a nine-stage journey ([VX §9][vx-ui]).
- **User story:** As a user whose agent cannot hear, I run the doctor and it tells me captions are off and STT has no key.
- **Acceptance sketch:** Every check has a pass, fail or skip result with a fix; the output can be attached to a bug report (content-free).
- **Privacy:** Output contains no transcript text or secrets.

### VA-DOCS-03 Quickstart per harness

- **What:** A short guide per supported harness (VA-AGENT-01 to 04): install, connect, first call, recommended harness permission settings.
- **Why:** Parity: Vibeconferencing documents Claude Code and Codex only ([VC §2.2][vc-harness]).
- **User story:** As an OpenCode user, I find a guide written for my harness, not adapted from another.
- **Acceptance sketch:** Each guide is tested by following it on a clean machine before release.
- **Privacy:** Each guide explains that the harness's model provider receives what the agent hears (VA-AGENT-16).

### VA-DOCS-04 Platform guide and capability matrix

- **What:** One page listing every meeting platform, what works on each (join, hear, speak, chat, share, record, captions, speaker names) and known limits.
- **Why:** Both products publish one ([VC §2.5][vc-plat]).
- **User story:** As a Teams user, I know before trying whether my agent can share its screen there.
- **Acceptance sketch:** The matrix is generated from the same data the product uses to enable features per platform.

### VA-DOCS-05 Deployment guide per target

- **What:** A guide for each target: macOS, Linux, container, Compose, Kubernetes (VA-DEPLOY-01 to 05, 03).
- **Why:** Parity with both ([VC §2.12][vc-deploy], [VX §8][vx-deploy]).
- **Acceptance sketch:** Each guide includes requirements, install, upgrade, backup (VA-DEPLOY-14) and uninstall; examples are run in CI.

### VA-DOCS-06 API and MCP tool reference generated from source

- **What:** The HTTP API reference and the MCP tool reference are produced from the code, with examples.
- **Why:** Vexa's docs disagree with its code in several places ([VX §13][vx-gaps]).
- **Acceptance sketch:** CI fails if the published reference differs from the code.

### VA-DOCS-07 Troubleshooting and known rough edges

- **What:** A troubleshooting page per symptom ("agent can't hear", "agent stuck in lobby") and a frank list of known limitations.
- **Why:** Parity: Vibeconferencing's honest troubleshooting docs ([VC §3][vc-gaps]).
- **Acceptance sketch:** Every typed failure reason (VA-JOIN-15) and every doctor check links to its troubleshooting entry.

### VA-DOCS-08 Privacy page

- **What:** A page that explains, for each configuration, what data leaves the machine and to whom: platform, STT and TTS providers, harness model provider, analytics, update checks. Includes legal notes on recording consent.
- **Why:** Neither product documents this; Vibeconferencing's "local only" marketing is overstated ([VC §0][vc-id]).
- **User story:** As a privacy reviewer, I can approve VoxAgent for my team from this one page.
- **Acceptance sketch:** Matches the in-app data-flow view (VA-PRIV-03) and the zero-egress test (VA-DEPLOY-15).

### VA-DOCS-09 Platform terms and account risk

- **What:** Guidance on meeting-platform terms of service for automated participants, and the risk of agent accounts being flagged.
- **Why:** Open upstream issue (#842) ([VC §2.5][vc-plat]).
- **Acceptance sketch:** One section per supported platform; states facts and links, not legal advice.

### VA-DOCS-11 Published docs site

- **What:** The docs are published as a website.
- **Why:** Vexa has a docs site ([VX §15][vx-src]); publishing depends on owner question Q-1 (GitHub Pages).
- **Acceptance sketch:** Built from `docs/` in CI; link checks pass.

## v1

### VA-DOCS-10 Timing tuning playbook

- **What:** A guide to every turn-taking and interruption setting (VA-VOICE-12 to 17): what it does, its default and when to change it.
- **Why:** Parity: Vibeconferencing's timing playbook covers about 70 constants ([VC §2.3][vc-voice]).
- **Acceptance sketch:** Generated from the settings definitions, with hand-written guidance per setting.

[vc-id]: ../../research/vibe-conferencing-feature-inventory.md#0-identity-and-confidence-read-first
[vc-sum]: ../../research/vibe-conferencing-feature-inventory.md#1-summary-table
[vc-harness]: ../../research/vibe-conferencing-feature-inventory.md#22-supported-harnesses
[vc-voice]: ../../research/vibe-conferencing-feature-inventory.md#23-voice-pipeline-stt-tts-vad-turn-taking
[vc-plat]: ../../research/vibe-conferencing-feature-inventory.md#25-meeting-platforms
[vc-ui]: ../../research/vibe-conferencing-feature-inventory.md#211-uiux
[vc-deploy]: ../../research/vibe-conferencing-feature-inventory.md#212-self-host--deploy
[vc-gaps]: ../../research/vibe-conferencing-feature-inventory.md#3-ux-observations-strengths-gaps
[vx-deploy]: ../../research/vexa-feature-inventory.md#8-deployment
[vx-ui]: ../../research/vexa-feature-inventory.md#9-ui-sdks-analytics
[vx-gaps]: ../../research/vexa-feature-inventory.md#13-gaps-and-weaknesses-voxagent-could-beat
[vx-src]: ../../research/vexa-feature-inventory.md#15-sources
