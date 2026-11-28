# Q-27: Per-PR docs site previews

- **Status:** open
- **Needed by:** docs site follow-up

## Question

Should the docs site get per-PR previews? GitHub Pages with the Actions source serves one site per repository, so previews at `/pr-<N>/` need the qontacts model (a `gh-pages` branch written with `GITHUB_TOKEN`, served by a publish workflow). Today a PR build is only a downloadable Pages artifact.

## Default we proceed with

No previews; reviewers use the artifact from the `docs` job.

## Context and links

- [Docs workflow](../../../.github/workflows/_docs.yml).

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
