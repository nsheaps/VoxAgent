# Docs travel with code

- A PR that changes behaviour users, self-hosters or developers can see updates the matching documentation **in the same PR**.
- Developer-facing changes (commands, tooling, CI, release flow, package layout) update `CLAUDE.md` and `README.md` as needed.
- Design changes update the relevant spec in `docs/specs/` or decision record in `docs/decisions/`. If an implementation deviates from a spec, record the deviation and the reason there.
- Every workspace has a reference page at `docs/reference/<workspace dir>.md`, e.g. `docs/reference/packages/protocol.md`. New workspaces also get their `nx.tags` and an entry in the `CLAUDE.md` package table.
- Never link to a file that does not exist yet; leave a `TODO` comment instead.
- Screenshots come from the Playwright suite, never by hand.
- Features that cannot be verified in the sandbox (audio devices, desktop shell, real provider APIs) are marked **unverified**, never described as working.
