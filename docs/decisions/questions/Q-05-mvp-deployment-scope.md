# Q-05: MVP deployment scope

- **Status:** answered
- **Needed by:** specs
- **Date answered:** 2026-11-28
- **Answer:** The MVP scope stays as in the deployment spec (native service, tray and thin UI on macOS and Linux plus container and Compose; Kubernetes in v1). Implementation order is the agents' call, but every part is specified (spec, architecture, style guide, wireframes) before any code is written (owner, 2026-11-28).

## Question

MVP deployment scope: must the MVP include the native boot service and tray on both macOS and Linux (VA-DEPLOY-04 to 07), or may it ship container and Compose first?

## Default we proceed with

MVP includes native service, tray and thin UI on macOS and Linux plus container and Compose; Kubernetes in v1.

## Context and links

- Requirements VA-DEPLOY-04 to 07 in [deployment and service](../../specs/deployment-and-service.md).

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
