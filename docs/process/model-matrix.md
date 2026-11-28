# Model matrix

Pick the cheapest model that does the job reliably. The same agent prompt may run on different models; override per call (`model:` on the Agent call or workflow `agent()` opts). Aliases follow the harness: `opus` (deepest reasoning), `sonnet` (default workhorse), `haiku` (fast/mechanical).

| Work                                                     | Agent                     | Model                                                                             | Why                                     |
| :------------------------------------------------------- | :------------------------ | :-------------------------------------------------------------------------------- | :-------------------------------------- |
| Architecture, trade-off analysis, spec review, decisions | `architect`, `tech-lead`  | opus                                                                              | Hard reasoning, long-lived consequences |
| Spec writing                                             | `spec-writer`             | opus                                                                              | Specs steer all code; errors compound   |
| Implementation from an approved spec                     | `software-eng`            | sonnet                                                                            | Well-scoped, test-driven                |
| Hard/ambiguous implementation, security-sensitive code   | `software-eng` (override) | opus                                                                              |                                         |
| Tests, CI quality gates                                  | `quality-eng`             | sonnet                                                                            |                                         |
| CI/CD, release, packaging                                | `ops-eng`                 | sonnet                                                                            |                                         |
| Docs, feature docs, screenshots wiring                   | `docs-writer`             | sonnet                                                                            |                                         |
| UX, wireframes, style guide                              | `designer`                | sonnet (opus for system design)                                                   |                                         |
| Multi-source research                                    | `researcher`              | sonnet (opus for stack-defining research)                                         |                                         |
| Task list, issue sync, status                            | `project-manager`         | haiku (sonnet for re-planning)                                                    | Mostly bookkeeping                      |
| Code/PR review, adversarial verification                 | `reviewer`                | sonnet; independent verifier on a different model than the author where practical |                                         |
| Formatting, renames, issue/label chores, link checks     | `chores`                  | haiku                                                                             | Mechanical                              |
| Codebase search                                          | `Explore`                 | built-in                                                                          |                                         |
| Implementation planning                                  | `Plan`                    | built-in                                                                          |                                         |

Rules of thumb: planning and review use a stronger or different model than implementation; never use opus for mechanical work; fan out independent work in parallel (one message, many agent calls); use worktree isolation only when parallel agents edit files.
