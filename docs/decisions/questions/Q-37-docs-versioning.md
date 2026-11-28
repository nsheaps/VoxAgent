# Q-37: Versioned docs site

- **Status:** open
- **Needed by:** first release

## Question

Should the docs site publish one version per release (with a version picker), or one site built from `main`?

## Default we proceed with

One unversioned site built from `main`. Pages about behaviour that is not built yet carry `Status: draft`.

## Context and links

- Raised by [docs and onboarding spec](../../specs/docs-and-onboarding.md) (`VA-DOCS-11`).
- Help links from the app use troubleshooting anchors (`VA-DOCS-07`). With one site from `main`, an older install may link to an anchor that has since changed; the troubleshooting registry is append-only, which limits this. GitHub Pages serves one site per repository, so versions would be folders inside it.

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
