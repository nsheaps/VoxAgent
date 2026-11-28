# Architecture

The "architecture" phase of the [workflow](../process/workflow.md): how the requirements in the [specs](../specs/README.md) fit together as running software. It comes after the specs and before the style guide, wireframes and code. Nothing here adds behaviour; where a view needs a choice the specs leave open, the choice is a [decision record](../decisions/README.md) and anything the owner must answer is an [owner question](../decisions/OPEN-QUESTIONS.md).

## Views

| View                                | Shows                                                                                             | Status |
| :---------------------------------- | :------------------------------------------------------------------------------------------------ | :----- |
| [System context](system-context.md) | VoxAgent as one box: the people and outside systems it talks to, and what crosses each line       | draft  |
| [Containers](containers.md)         | The processes and stores inside one deployment: service, bot workers, clients, speech, storage    | draft  |
| [Runtime views](runtime.md)         | Session lifecycle, voice pipeline data flow, listen loop and harness interaction, service restart | draft  |
| [Deployment views](deployment.md)   | Native macOS and Linux, container and Compose, Kubernetes (v1)                                    | draft  |
| [Module map](module-map.md)         | Future Nx workspaces with their `scope:` and `platform:` tags and allowed dependencies            | draft  |

## Principles

These follow from the specs and the accepted-for-now decisions; every view must respect them.

1. **The service owns all state; clients are stateless.** The tray, desktop window and browser hold no session state, so closing them never disturbs a call (`VA-DEPLOY-07`, [deployment spec §2](../specs/deployment-and-service.md#2-architecture)).
2. **Control plane and media plane are separate processes.** `voxagentd serve` handles the API, sessions, permissions and storage; each session's bot worker handles the browser and all audio ([decision 0013](../decisions/0013-media-plane-in-bot-worker.md), `VA-DEPLOY-10`).
3. **Harnesses exchange text only.** Speech-to-text and text-to-speech stay inside VoxAgent ([agent harness spec §3](../specs/agent-harness-and-tools.md#3-architecture)).
4. **One capability set, two surfaces.** Every MCP tool is also an HTTP operation, and both pass the same permission gate (`VA-AGENT-05`, `VA-AGENT-15`).
5. **Meeting content never leaves by accident.** It goes only to the meeting platform and the providers the operator chose; analytics and metrics never carry it (`VA-OBS-04`, `VA-PRIV-03`, `VA-DEPLOY-16`).
6. **Same behaviour on every target.** Native, container and Kubernetes run the same service and worker; only OS features differ, and the service declares them (`VA-DEPLOY-08.AC2`).

## Conventions

- **Diagrams are Mermaid** in the Markdown file, validated before merge, as in the [specs](../specs/README.md#conventions).
- **Every element cites requirement IDs** (`VA-<AREA>-<nn>`) from the [feature matrix](../product/feature-matrix.md), in the diagram label where it fits and always in the element table under the diagram. An element with no requirement behind it does not belong in a view.
- **Tier** follows the matrix: elements that only exist from `v1` are marked `v1`.
- **Names are binding once code exists.** Process names (`voxagentd serve`, `voxagentd worker`, `voxagent mcp`) come from the specs; changing them is a spec change.

## Decisions made in this phase

| ID                                                     | Title                                   | Status   |
| :----------------------------------------------------- | :-------------------------------------- | :------- |
| [0013](../decisions/0013-media-plane-in-bot-worker.md) | Media plane in the session's bot worker | proposed |
| [0014](../decisions/0014-service-state-store.md)       | Service state store and a single writer | proposed |
| [0015](../decisions/0015-workspace-map.md)             | Workspace map                           | proposed |

Owner questions raised in this phase: [Q-40](../decisions/questions/Q-40-local-speech-engine-placement.md) (local speech engine placement) and [Q-41](../decisions/questions/Q-41-service-high-availability.md) (service high availability).
