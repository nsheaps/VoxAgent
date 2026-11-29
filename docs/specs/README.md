# Specs

The "specs" phase of the [workflow](../process/workflow.md). Each spec turns one area's [feature doc](../product/README.md) into testable requirements, interfaces and data contracts. No code lands without the spec that governs it ([spec-driven rule](../../.claude/rules/spec-driven.md)).

## Conventions

- **One spec per area**, one PR per spec. Spec changes are their own PR.
- **Requirement IDs** are the stable `VA-<AREA>-<nn>` IDs from the [feature matrix](../product/feature-matrix.md). Specs never renumber or invent feature IDs; new behaviour first gets a row in the matrix.
- **Acceptance criteria** are numbered per requirement: `VA-VOICE-04.AC2` is the second criterion of `VA-VOICE-04`. Tests and PRs cite them.
- **Tier** is the matrix target: `MVP`, `v1` or `later`. `later` requirements are listed for traceability only and are not specified in detail.
- **Normative words:** MUST, MUST NOT, SHOULD and MAY as in [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119).
- **Contracts** are written as TypeScript type sketches. They state the shape of data and calls, not an implementation; field names are binding once code exists, and changing them is a spec change.
- **Open owner questions** are cited by number (`Q-n`, [OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md)) together with the default the spec assumes. When the owner answers, the spec is updated in its own PR.
- **Defaults** (timings, thresholds) are starting values. Each is a setting unless the spec says otherwise, and each is checked against measurements once code exists.
- **Diagrams** are Mermaid and are validated before merge.

## Index

| Spec                                                           | Area                           | IDs                 | Status |
| :------------------------------------------------------------- | :----------------------------- | :------------------ | :----- |
| [voice-pipeline.md](voice-pipeline.md)                         | Voice pipeline                 | `VA-VOICE`          | draft  |
| [agent-harness-and-tools.md](agent-harness-and-tools.md)       | Agent harness and tools        | `VA-AGENT`          | draft  |
| [meeting-join-and-platforms.md](meeting-join-and-platforms.md) | Meeting join and platforms     | `VA-JOIN`           | draft  |
| [meeting-participation.md](meeting-participation.md)           | Meeting participation          | `VA-PART`           | draft  |
| [deployment-and-service.md](deployment-and-service.md)         | Deployment and service         | `VA-DEPLOY`         | draft  |
| [analytics-metrics-privacy.md](analytics-metrics-privacy.md)   | Analytics, metrics and privacy | `VA-OBS`, `VA-PRIV` | draft  |
| [legal-documents.md](legal-documents.md)                       | Legal documents                | `VA-PRIV`           | draft  |
| [docs-and-onboarding.md](docs-and-onboarding.md)               | Docs and onboarding            | `VA-DOCS`           | draft  |

The next phase, [architecture](../architecture/README.md), shows how these specs fit together as processes, runtime flows and deployments.

Status values: `draft` (merged, may change freely before code), `accepted` (code depends on it; changes need a decision record), `superseded`.
