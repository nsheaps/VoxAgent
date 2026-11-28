# Test-driven development

- **Red, green, refactor.** Write the failing test (or fixture) first, run it and see it fail for the right reason, then write the code, then clean up. PRs are reviewed tests-first.
- **Unit tests** (`*.test.ts` next to the source, Vitest `unit` project): every new function, schema and module. Pure and fast: no network, no real git, no real database.
- **Integration tests** (`*.integration.test.ts`, Vitest `integration` project): anything that crosses a process, git, filesystem, database or network boundary. Build throwaway fixtures (temp dirs, temp git repos, containers) and clean them up.
- **Test behaviour, not implementation.** Assert on outputs and observable effects. A test must fail if the behaviour it names breaks; when adding a gate, prove it by breaking the code once (mutation check) before relying on it.
- **No skipped or focused tests on `main`** (`it.skip`, `it.only`, `describe.only`). Do not delete or loosen a failing test to get green; fix the code or explain in the PR why the test was wrong.
- **Bugs get a regression test** that fails before the fix.
- Run `mise run test` locally before pushing; run `mise run check` before asking for review.
