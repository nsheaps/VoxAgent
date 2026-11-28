# 0009 — Harness attachment modes

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking)

## Context

[Decision 0006](0006-harness-layer-acp.md) (proposed) makes VoxAgent an ACP **client** that drives each harness as an ACP agent subprocess, plus an MCP server for meeting tools. The [agent harness feature doc](../product/features/agent-harness-and-tools.md) describes the opposite direction for the MVP: the user's own harness session ("I tell my session 'join this call'") calls VoxAgent's MCP tools, and "VoxAgent launches and sandboxes the agent process" (`VA-AGENT-19`) is a `later` feature. Resuming an existing harness session in a call (`VA-AGENT-13`) is `v1`. The spec needs one answer for who starts whom.

## Options considered

1. **Managed only (ACP first).** VoxAgent spawns every harness over ACP. Uniform control and permission prompts, but the user cannot bring the session they already have open, ACP is stdio-only so the harness must run beside the service, and it makes `VA-AGENT-19`-style process management an MVP dependency.
2. **Attached only (MCP first).** The harness runs wherever the user runs it and connects to VoxAgent's MCP server. Matches the feature doc and the reference products; no resume or launch by VoxAgent.
3. **Attached in MVP, managed added in v1.** MCP attachment is the one required path; ACP-managed mode arrives with `VA-AGENT-13` and is the base for `VA-AGENT-19`.

## Decision

Option 3. In the MVP every harness **attaches**: it connects to the VoxAgent MCP server (a stdio shim or Streamable HTTP) with a per-agent token, and drives the call through the listen loop and tools. In v1, VoxAgent can also run a harness in **managed** mode as an ACP client (0006), used to resume a harness session into a call (`VA-AGENT-13`) and to answer ACP permission requests by policy. Both modes use the same MCP tools and permission gate, so a harness behaves the same either way. This refines the scope and timing of 0006; it does not reverse it.

## Consequences

- The MVP does not depend on ACP adapters for Claude Code or Codex, only on MCP, which all four harnesses support.
- Permission prompts raised inside the harness (its own tools) are not visible to VoxAgent in attached mode; VoxAgent gates only its own tools. Setup guidance must cover the harness's own permission settings (`VA-AGENT-16`).
- Spike S4 (ACP round trip) moves from an MVP blocker to a v1 blocker.
- If the owner prefers managed-first, the spec's tool and permission contracts stay valid; only setup (`VA-AGENT-07`) and lifecycle change.
