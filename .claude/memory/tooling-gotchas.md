# Tooling gotchas

- Format with the repo-pinned Prettier (`./node_modules/.bin/prettier --write <paths>`), never `npx prettier`: a different version fails CI lint.
- Run `prettier --check .` before pushing; CI lint gates every PR.
- Do not commit `.claude/worktrees/` (agent worktrees).
- mise may be unavailable in the agent sandbox; run the wrapped bun scripts directly and rely on CI.
