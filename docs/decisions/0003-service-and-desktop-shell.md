# 0003 — Service/UI split and desktop shell

- Status: proposed (owner-approved direction, pending spikes S2 and S3)
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking)
- Owner answer: Q-16, 2026-11-28 (see [Owner answers](#owner-answers))

## Context

From the stack research (docs/research/stack-options.md §1). Spikes S1–S5 in that report should confirm the riskiest assumptions before this is accepted. The spikes that test this decision are S2 (macOS TCC for a LaunchAgent in the signed bundle) and S3 (Tauri 2 tray on GNOME with and without an SNI host, and KDE) ([spikes](../research/stack-options.md#spikes-recommended-before-accepting-decisions)).

## Decision

Run `voxagentd` as its own OS-registered service (macOS LaunchAgent via SMAppService, Linux systemd user unit; `loginctl enable-linger` for boot) with a Tauri 2 tray/UI app that is only a client of the service and can target a remote backend. Runner-up: Electrobun as the tray/UI app.

## Owner answers

- **Q-16, 2026-11-28** ([open questions](OPEN-QUESTIONS.md)), verbatim: "Q16 yes tauri + rust is okay to use". <!-- TODO: link docs/decisions/questions/Q-16-tauri-or-electrobun.md once #59 merges. -->
- Reading: a Rust layer in the desktop shell is acceptable and Tauri 2 is the approved desktop shell (tray and thin UI). Everything else stays TypeScript.
- Effect on status: the owner has approved the direction, but this record stays `proposed` until S2 and S3 pass. If S3 fails, the Linux tray falls back to the launcher entry (`VA-DEPLOY-05.AC3`) before the runner-up is reconsidered; Electrobun returns only if Tauri 2 itself fails a spike. The answer does not accept decisions 0004 to 0008.

## Consequences

Tauri helper binaries are children of the app and may not survive its exit, so the service needs its own registration. macOS starts per-user agents at login, not boot (Q-15). Mic capture on macOS may need the signed UI app (spike S2). Linux tray needs a launcher fallback (GNOME). The repository gains one Rust crate, the Tauri shell; see the next section.

## Rust in this repo

Rust is allowed only in the Tauri shell crate. The service, workers, CLI, UI and shared packages stay TypeScript. Before any Rust code lands, these items need a spec or decision record (each its own PR, per the [spec-driven rule](../../.claude/rules/spec-driven.md)):

| Item | What to specify                                                                                                                                                                                                                                                                                                                                | Depends on                |
| :--- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------ |
| R-1  | **Toolchain pin.** An exact Rust toolchain in `mise.toml` (and `rust-toolchain.toml` if cargo needs it), covered by `mise run check:pins`; exact versions for `tauri` and its plugins in `Cargo.toml`, a committed `Cargo.lock`, Renovate rules that bump `tauri` and `@tauri-apps/*` together.                                                | —                         |
| R-2  | **Cargo workspace placement.** The crate lives under `apps/desktop` (`apps/desktop/src-tauri`), with a root or app-level cargo workspace decided once; the Bun workspace and the cargo workspace must not overlap.                                                                                                                             | R-1                       |
| R-3  | **Nx tags.** How `apps/desktop` is tagged (`scope:client`, `platform:native` per [decision 0002](0002-nx-tag-taxonomy.md)), whether the Rust crate is an Nx project with `build`/`typecheck`/`test` targets, and how `@tauri-apps/*` imports stay out of `platform:none` and `platform:web` packages. Revisits Q-24.                           | R-2, Q-24                 |
| R-4  | **CI gates for Rust.** `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test`, `cargo deny` (licences compatible with GPL-3.0-only, advisories) and the lockfile in `osv-scanner`, each as a `mise run` task called by a CI job, proven to fail on a broken fixture ([validation-first](../../.claude/rules/validation-first.md)).      | R-1, R-2                  |
| R-5  | **Signing and updater.** macOS signing and notarisation of the app bundle that holds `voxagentd` (Q-30); the Tauri updater's key, channel and its interaction with `VA-DEPLOY-13` (Q-32); unsigned development builds until both exist.                                                                                                        | Q-30, Q-32                |
| R-6  | **Shell to service transport.** How the shell reaches `voxagentd`: today the specs say the HTTP API on `127.0.0.1:7316` with the operator token (`VA-DEPLOY-06`, `VA-DEPLOY-09`); decide whether the tray uses that from Rust or from the webview, whether a Unix socket replaces loopback TCP locally, and how the Rust side reads the token. | deployment spec §3.1, R-2 |

## Follow-up

Items R-1 to R-6 are tracked in [#71](https://github.com/nsheaps/VoxAgent/issues/71).
