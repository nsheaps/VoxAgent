# 0012 — Encryption at rest: key management

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking)

## Context

`VA-PRIV-06` (v1) requires transcripts, recordings, boards and secrets to be encrypted on disk so that a copied data directory reveals no content. The hard part is where the key lives on each target: a native app has an OS keychain, a container and a Kubernetes pod do not, and headless Linux often has no Secret Service.

## Options considered

1. **Full-disk or volume encryption only** (FileVault, LUKS, encrypted volumes). No work in VoxAgent, but a copied data directory or backup is plaintext, which fails the acceptance test.
2. **Application-level envelope encryption with a master key from the platform's key store.** Each stored object gets a random data key (AES-256-GCM); data keys are wrapped by one master key. The master key comes from the macOS Keychain, the Linux Secret Service, or, on containers and Kubernetes, a key file or secret mounted by the operator.
3. **A passphrase typed at start-up.** Strongest at rest, but a boot service could not start unattended, which defeats `VA-DEPLOY-04` and `05`.

## Decision

Option 2. The master key source is, in order: an operator-provided key file (`VOXAGENT_MASTER_KEY_FILE`, used by containers and Kubernetes secrets); the OS key store on native installs; otherwise a generated key file inside the config directory (not the data directory), with a warning in the UI and doctor that the key sits on the same disk. Backups include wrapped data keys but never the master key. Key rotation re-wraps data keys without re-encrypting content.

## Consequences

- Losing the master key loses the data; the deployment guide says so and the backup command reminds the operator to store the key separately.
- Search over transcripts needs decrypting in memory; acceptable at the expected data sizes.
- Metrics and analytics are not encrypted (they contain no content).
