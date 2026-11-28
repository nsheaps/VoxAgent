# 0003 — Service/UI split and desktop shell

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking)

## Context

From the stack research (docs/research/stack-options.md §1). Spikes S1–S5 in that report should confirm the riskiest assumptions before this is accepted.

## Decision

Run `voxagentd` as its own OS-registered service (macOS LaunchAgent via SMAppService, Linux systemd user unit; `loginctl enable-linger` for boot) with a Tauri 2 tray/UI app that is only a client of the service and can target a remote backend. Runner-up: Electrobun as the tray/UI app.

## Consequences

Tauri helper binaries are children of the app and may not survive its exit, so the service needs its own registration. macOS starts per-user agents at login, not boot (Q-15). Mic capture on macOS may need the signed UI app (spike S2). Linux tray needs a launcher fallback (GNOME). Rust layer in Tauri (Q-16).
