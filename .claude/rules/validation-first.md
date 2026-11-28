# Validation first

- **No unchecked code.** The CI job, test harness or conformance suite that checks a component lands in the same PR as the component, or earlier.
- **CI is the source of truth.** A change is validated when CI is green, not when it works on your machine. If local and CI results differ, that is a bug to fix.
- **Same commands everywhere.** CI runs `mise run <task>`; tasks wrap `bun run …` scripts; workflow YAML holds no build logic. To reproduce CI locally: `mise install && bun install --frozen-lockfile && mise run check`.
- **Never weaken a gate to get green**: no disabling lint rules inline, no `any`, no `@ts-ignore`, no `continue-on-error`, no lowering coverage of a check, no `[skip ci]`. If a gate is wrong, change it in its own reviewed commit with the reason.
- **Prove new gates catch failures.** When adding a check, show it failing on a deliberately broken input (a fixture or a one-off local mutation) before trusting it.
- **Secrets are optional at PR time.** Jobs that need secrets (release tagging, signing) must detect their absence, emit `::warning::`, and fall back or skip; they must never turn `main` red because an owner setup step is pending.
