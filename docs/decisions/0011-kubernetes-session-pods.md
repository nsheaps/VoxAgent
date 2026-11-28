# 0011 — Kubernetes session pods

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking)

## Context

`VA-DEPLOY-03` (v1) asks for Kubernetes with each meeting session isolated in its own workload, egress restricted by policy, and sessions that survive a service replica restart or fail with a reason. Elsewhere the service runs one bot worker process per session ([meeting join spec](../specs/meeting-join-and-platforms.md)). Vexa runs a pod per bot through its own runtime API but ships no NetworkPolicy ([Vexa inventory §8](../research/vexa-feature-inventory.md#8-deployment)).

## Options considered

1. **One pod, many workers.** The service pod runs every bot worker as a child process. Simple, but no per-session isolation, one network policy for everything, and a pod restart ends every session.
2. **Pod per session, created by the service.** The service (a Deployment) creates one Pod per session through the Kubernetes API, labelled with the session id; a per-session NetworkPolicy allows egress only to the meeting platform and the providers that session uses.
3. **An operator with a custom resource.** A `VoxSession` CRD reconciled by a controller. Most Kubernetes-native, but a second program to build and version, and CRDs need cluster-admin to install.

## Decision

Option 2. The service runs with a ServiceAccount limited to creating, watching and deleting Pods and NetworkPolicies in its own namespace. Each session pod runs the same image in bot-worker mode and connects back to the service. Session state lives in the service's database, so a restarted service replica re-attaches to running session pods by label instead of ending them. Option 3 stays possible later, reusing the same pod template.

## Consequences

- The Helm chart (or manifests) needs namespace-scoped RBAC only, no cluster-wide permissions.
- Per-session egress policy needs provider host names resolved to policies; CNI plugins without FQDN policy support get an IP allow-list or a documented egress proxy instead.
- The bot worker must run as a separate process type in every target, which the native and container targets already do.
