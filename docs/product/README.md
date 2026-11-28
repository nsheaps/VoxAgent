# Product

What VoxAgent does, in user terms. This is the "feature docs" phase of the [workflow](../process/workflow.md): it comes after the research inventories and before the specs.

VoxAgent lets AI agents (Claude Code, OpenCode, Codex, Hermes and any MCP or HTTP agent) join voice and video meetings as participants: they hear, speak, chat and show their work. It is free, open source and fully self-hostable.

## Documents

| Document                               | Purpose                                                                                                                                        |
| :------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| [feature-matrix.md](feature-matrix.md) | Every feature with a stable ID (`VA-<AREA>-<nn>`), its status in the two reference products, and VoxAgent's target (MVP, v1, later, non-goal). |
| `features/<area>.md`                   | One page per area describing each feature: what, why, user story, acceptance sketch, edge cases, privacy.                                      |

Areas and their ID prefixes:

| Area                                                                             | ID prefix           | Feature doc                                                                      |
| :------------------------------------------------------------------------------- | :------------------ | :------------------------------------------------------------------------------- |
| Meeting join and platforms                                                       | `VA-JOIN`           | [features/meeting-join-and-platforms.md](features/meeting-join-and-platforms.md) |
| Voice pipeline (STT, TTS, VAD, turn-taking, interruptions)                       | `VA-VOICE`          | [features/voice-pipeline.md](features/voice-pipeline.md)                         |
| Agent harness and tools (incl. MCP, permissions)                                 | `VA-AGENT`          | [features/agent-harness-and-tools.md](features/agent-harness-and-tools.md)       |
| Meeting participation (modes, chat, whiteboard, screen, memory)                  | `VA-PART`           | [features/meeting-participation.md](features/meeting-participation.md)           |
| Deployment and service (container, Compose, Kubernetes, native service and tray) | `VA-DEPLOY`         | [features/deployment-and-service.md](features/deployment-and-service.md)         |
| Analytics, metrics and privacy                                                   | `VA-OBS`, `VA-PRIV` | [features/analytics-metrics-privacy.md](features/analytics-metrics-privacy.md)   |
| Docs and onboarding                                                              | `VA-DOCS`           | [features/docs-and-onboarding.md](features/docs-and-onboarding.md)               |

## Sources

- [Vibeconferencing feature inventory](../research/vibe-conferencing-feature-inventory.md): the primary parity target.
- [Vexa feature inventory](../research/vexa-feature-inventory.md): the secondary reference.
- Owner constraints in [CLAUDE.md](../../CLAUDE.md) and [.claude/rules/privacy-analytics.md](../../.claude/rules/privacy-analytics.md).

## Rules for these docs

- Feature IDs are stable: never renumber or reuse one. A dropped feature keeps its row with target `non-goal` and a reason.
- Describe behaviour, not implementation. Technology choices go in decision records (`docs/decisions/`).
- Every claim about another product cites the research inventories; do not add facts they do not contain.
- Questions for the owner go in [OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md).
