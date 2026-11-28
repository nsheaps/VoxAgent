# 0016 — Platform order and attach modes

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking)

## Context

The owner answered [Q-8](questions/Q-08-platform-order.md) on 2026-11-28: "Platform order after Google Meet: Zoom, Teams; Slack, Discord next; then WhatsApp, Telegram; phone jitsi, sip later", and [Q-17](questions/Q-17-laptop-mic-capture.md): "no, audio from meetings, but having a direct conversation should be in scope in the slack and discord step". The feature matrix has only four targets (`MVP`, `v1`, `later`, `non-goal`), so the answer has to be mapped onto them. Every platform is specified before it is implemented (owner rule, [Q-5](questions/Q-05-mvp-deployment-scope.md)); implementation order is the agents' call.

Research for the [meeting join spec §10](../specs/meeting-join-and-platforms.md#10-requirements-v1) also showed that not every platform can be joined through its web client: Discord forbids automating user accounts, and Telegram's call methods are for user accounts over MTProto, not the web client.

## Options considered

1. **One tier per step.** Add tiers such as `v2` and `v3` for steps 3 and 4. Matches the order exactly but changes the matrix legend, and every spec's tier column, for an ordering that the owner gave as priority, not as releases.
2. **v1 for steps 2 to 4, later for step 5, order kept as a ranked list.** The owner put "later" only on step 5. Steps 2 to 4 become `v1` and the meeting join spec lists the steps in order.
3. **Keep the old tiers** (Slack, Discord, WhatsApp, Telegram later). Contradicts the answer.

For the platform connection: (a) web client only, as the MVP assumed; (b) an **attach mode** per adapter: `browser`, `api` or `telephony`, chosen per platform from what its terms and documentation allow.

## Decision

Option 2 and (b).

- Steps 2 to 4 (Zoom, Teams; Slack, Discord, direct conversations; WhatsApp, Telegram) are `v1`; Jitsi, phone and SIP are `later`. The meeting join spec §1.1 keeps the owner's order as a ranked list; teams may work on several steps at once, but a platform's spec section exists before its code.
- Adapters declare `attach: 'browser' | 'api' | 'telephony'`. Meet, Zoom, Teams, Slack and WhatsApp Web are `browser`; Discord, WhatsApp Business calling and Telegram are `api`; phone and SIP will be `telephony`. The session lifecycle, reasons and events stay the same for all three.
- A **direct conversation** (one human and the agent, platform-hosted) is a session kind, not a new platform (`VA-JOIN-23`). The host machine's microphone stays out of scope.
- WhatsApp and Telegram adapters refuse to start until the operator acknowledges the platform terms notice, because their terms may exclude AI agents ([Q-62](questions/Q-62-messaging-platform-terms.md)).

## Consequences

- `v1` grows by Slack, Discord, WhatsApp, Telegram, inbound calls, direct conversations and inbound-call allowlists (`VA-PRIV-07`); Jitsi moves out of `v1`.
- The adapter contract gains `attach`, `inbound`, `directConversation`, `listenInbound` and three reasons; [decision 0010](0010-platform-adapter-packs.md) packs apply to `api` adapters only as timeouts and flags.
- The test platform gains profiles (meeting join spec §8.1) so every v1 platform's behaviour runs in CI without accounts.
- `api` adapters bring protocol clients (Discord voice with DAVE, MTProto with tgcalls, WebRTC for WhatsApp) into the bot worker; their libraries are chosen in spikes before code.
