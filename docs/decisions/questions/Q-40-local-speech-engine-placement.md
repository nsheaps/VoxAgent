# Q-40: Local speech engine placement

- **Status:** open
- **Needed by:** first worker implementation (MVP)

## Question

Should local speech models (STT, TTS) load **inside each session's bot worker**, or once per host in a **shared speech server** that every session's worker calls?

## Default we proceed with

In the worker, per session. A shared speech server is an opt-in configuration (the Compose `local-voice` profile, `VA-DEPLOY-02.AC1`).

## Context and links

- Raised in [decision 0013](../0013-media-plane-in-bot-worker.md) and the [containers view](../../architecture/containers.md).
- In the worker: each session's audio stays in its own process (and, on Kubernetes, its own pod), matching the per-session isolation of `VA-DEPLOY-10` and [decision 0011](../0011-kubernetes-session-pods.md). The cost is memory: each worker loads its own models, so four concurrent sessions (`VA-DEPLOY-10.AC2`) load them four times.
- Shared server: models load once and a GPU can be shared, but one process hears every session's audio, and a crash of that process stops speech in every call.
- Both use the same provider contracts ([voice spec §4.2](../../specs/voice-pipeline.md#42-providers)), so switching the default later is a configuration change, not a code change.

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
</content>
