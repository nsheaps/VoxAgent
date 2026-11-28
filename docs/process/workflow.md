# Workflow

```mermaid
flowchart LR
  A[AI structure] --> B[Feature inventory]
  B --> C[Feature docs]
  C --> D[Specs]
  D --> E[Architecture diagrams]
  E --> F[Style guide]
  F --> G[Wireframes]
  G --> H[Code + UI]
```

1. Every unit of work is a GitHub issue → a task → one small PR.
2. Branch `claude/<topic>`; rebase on `origin/main`; open a draft PR; when CI is green and the PR is atomic, mark ready and merge (squash). No human review is needed; the owner is notified through decision records.
3. Docs, specs and diagrams (mermaid) are first-class deliverables and land before the code they govern.
4. Anything needing the owner: add a file under `docs/decisions/questions/` and one row in the index `docs/decisions/OPEN-QUESTIONS.md`, keep working on unblocked work.
5. Repo-agnostic improvements to our AI setup become plugins in `nsheaps/ai-mktpl`.
