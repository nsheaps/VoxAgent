# 0006 — Agent harness layer

- Status: proposed; superseded in part by [decision 0009](0009-harness-attachment-modes.md)
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking)

## Context

From the stack research (docs/research/stack-options.md §4). Spikes S1–S5 in that report should confirm the riskiest assumptions before this is accepted.

## Decision

> **Superseded in part by [decision 0009](0009-harness-attachment-modes.md).** In the MVP, harnesses attach to VoxAgent over MCP; VoxAgent driving a harness as an ACP client (below) is the v1 managed mode. The owner's confirmation is open as Q-29 ([open questions](OPEN-QUESTIONS.md)).

Control harnesses over ACP with VoxAgent as the ACP client, plus a VoxAgent MCP server exposing meeting tools (speak, transcript, chat). STT/TTS stay inside VoxAgent; harnesses run on the same host or pod. Build on ACP v1 (v2 is Preview). Claude Code needs the user's own key or install.

## Consequences

OpenCode and Hermes speak ACP natively; Claude Code and Codex go through adapters. Claude Agent SDK terms prohibit offering claude.ai login in third-party products.
