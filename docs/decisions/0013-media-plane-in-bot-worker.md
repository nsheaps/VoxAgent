# 0013 — Media plane in the session's bot worker

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking; see [Q-40](questions/Q-40-local-speech-engine-placement.md))

## Context

The specs fix two process types, `voxagentd serve` and one `voxagentd worker` per session ([deployment spec §2](../specs/deployment-and-service.md#2-architecture)), and the stack research runs bots and speech in worker processes ([decision 0004](0004-backend-runtime.md)). They do not say where the voice pipeline runs: VAD, the turn state machine, barge-in and the STT and TTS calls. That choice sets what crosses the process boundary, whether a Kubernetes session pod ([decision 0011](0011-kubernetes-session-pods.md)) can keep a call going while the service restarts, and whether the barge-in budget (`voxagent_bargein_stop_seconds` p95 0.15 s, [voice spec §8](../specs/voice-pipeline.md#8-latency-budget)) can be met.

## Options considered

1. **Media in the service.** The worker streams 20 ms audio frames to the service, which runs VAD, STT, turn-taking and TTS and streams audio back. One place for speech engines, but every frame crosses a process (or, on Kubernetes, a network) boundary twice, the service becomes CPU-bound, a service restart cuts every call's audio, and per-session isolation is lost.
2. **Media in the bot worker (chosen).** The worker that holds the browser also runs the media plane and calls the speech providers. Only text and control cross to the service.
3. **A third process per session for media.** Browser worker and media worker side by side. Isolates Chromium from native speech addons, but doubles the processes per session and puts audio on an IPC hop again.

## Decision

Option 2.

- **The bot worker owns the media plane** for its session: capture and virtual microphone, always-on VAD, caption reader, speaker attribution, the turn state machine and urgency queue, playout and barge-in, and the STT and TTS provider clients.
- **The service owns the control plane**: the session record and state machine, the permission gate, the input log (it assigns `seq`), transcript and chat storage, settings and secrets, analytics and `/metrics`.
- **Worker channel.** The worker opens one WebSocket to the service (loopback on native and container targets, the cluster Service on Kubernetes) and authenticates with a single-use session worker credential handed to it at start. Service to worker: join, leave, enqueue and withdraw utterances, mode and setting changes, the provider configuration with any provider secrets (kept in worker memory only, never written to disk). Worker to service: adapter events, transcript segments (draft and final), chat, turn events, speak results, metric observations and redacted log lines. Messages are JSON and versioned with the protocol package. **Audio never crosses the channel.**
- **Local speech engines** load inside the worker by default. A deployment can instead point providers at one shared speech server per host (the Compose `local-voice` profile); the default between the two is [Q-40](questions/Q-40-local-speech-engine-placement.md).
- **Service restarts.** The worker keeps the call running and buffers outgoing events (at least 10 minutes) while it reconnects; on reconnect the service re-attaches and assigns `seq` to the buffered items in order. On Kubernetes this gives `VA-DEPLOY-03.AC4`. On native targets the workers are children of the service and end with `service_restarted` when it stops, as the meeting join spec already allows.
- **Runtime.** The worker runs on Node until spike S1 shows the native speech and WebRTC packages work under Bun ([decision 0004](0004-backend-runtime.md)); the channel protocol does not depend on the runtime.

## Consequences

- The latency-critical loop (VAD to barge-in stop) stays inside one process; the listen loop adds one local hop, budgeted at 0.05 s p50 (`voxagent_listen_deliver_seconds`).
- A worker needs network access to the providers its session uses; on Kubernetes the per-session NetworkPolicy already allows exactly that (decision 0011).
- With in-worker engines each session loads its own models, so memory grows with concurrent sessions; `workers.maxMemoryMb` and the measured per-session figures (`VA-DEPLOY-10.AC2`) must account for it.
- Recording (`VA-PART-12`, v1) is the one feature that persists audio; the worker encrypts and streams recording chunks to the service's store through a separate upload path, specified with that feature, not over the event channel.
- Turn-taking logic can live in a platform-free package and be driven by a deterministic clock in tests ([voice spec §10](../specs/voice-pipeline.md#10-verification)); only the engines and the browser are native.
