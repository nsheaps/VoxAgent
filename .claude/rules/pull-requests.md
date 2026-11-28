# Pull requests

- All work goes through PRs; never push to `main`. One logical change per PR, as small as possible.
- Branch `claude/<topic>`, rebase on `origin/main` before pushing, open a **draft** PR, mark ready and **merge (squash) as soon as CI is green**. No human review is required; do not leave PRs idle.
- PR title: Conventional Commit, lowercase subject, <70 chars. PR body: summary, link to issue (`Closes #N`), spec requirement IDs, test plan.
- Never `[skip ci]`. Never weaken a gate to get green.
- After merge, delete the branch and start the next stream from fresh `main`.
