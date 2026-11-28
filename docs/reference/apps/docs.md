# `@voxagent/docs`

The documentation site: Astro Starlight rendering the repository's `docs/` folder.

| Field      | Value                                                                      |
| ---------- | -------------------------------------------------------------------------- |
| Path       | `apps/docs/`                                                               |
| Licence    | GPL-3.0-only (the repository licence)                                      |
| Nx tags    | `scope:docs`, `platform:web`                                               |
| Depends on | no workspace packages                                                      |
| Status     | Builds and link-checks in CI; publishes once GitHub Pages is enabled (Q-1) |

## Role

`docs/` is the single source of truth and is written for GitHub (relative links between `.md` files, a `# Title` on the first line). The site is generated from it; nothing under `apps/docs/src/content/docs/` is committed or edited by hand.

Choice of Astro Starlight: [decision 0005](../../decisions/0005-ui-and-docs-frameworks.md) and [stack options, section 3](../../research/stack-options.md). The layout follows `nsheaps/qontacts` `apps/docs`.

## How it builds

`bun run build` in `apps/docs` (or `mise run build` for every workspace) runs three steps:

1. `scripts/sync-content.ts` turns each `docs/**/*.md` into a Starlight page: title from the H1, an edit link to the source, relative links rewritten to site routes, and links to files outside `docs/` rewritten to GitHub. A link to a file that does not exist fails the build.
2. `astro build` renders the site into `apps/docs/dist/`, with Pagefind search.
3. `scripts/check-links.ts` reads the built HTML and fails on any internal link, asset or `#fragment` that does not resolve. It runs offline; external links are not fetched.

The sidebar has one group per top-level folder of `docs/`, so a new folder (for example `docs/specs/`) appears without a config change. `docs/README.md`, when it exists, becomes the "All documents" page; `docs/<dir>/README.md` becomes that folder's index. The landing page is `src/landing/index.mdx`.

## Configuration

| Variable    | Default                     | Meaning                                                           |
| ----------- | --------------------------- | ----------------------------------------------------------------- |
| `DOCS_SITE` | `https://nsheaps.github.io` | Site origin.                                                      |
| `DOCS_BASE` | `/VoxAgent/`                | Path the site is served from. Any other base is marked `noindex`. |

## Commands

- `mise run docs:dev`: sync and start the dev server.
- `mise run docs:build`: build and link-check only this workspace (what CI's `_docs` job runs).
- `mise run build`: includes this workspace; the link check is part of it.
- `mise exec -- bun run test:unit apps/docs`: unit tests for the converters and the link checker.

## Publishing

Two jobs in `ci.yml`, both with read-only build code:

1. `docs` ([`_docs.yml`](https://github.com/nsheaps/VoxAgent/blob/main/.github/workflows/_docs.yml)) runs on every PR and push: `mise run docs:build`, then uploads `apps/docs/dist` as a GitHub Pages artifact. On a PR the artifact (run summary, Artifacts) is the way to inspect the rendered site.
2. `deploy-docs` ([`_deploy-docs.yml`](https://github.com/nsheaps/VoxAgent/blob/main/.github/workflows/_deploy-docs.yml)) runs on push to `main` only, after every other job. It runs `mise run pages:status` ([`scripts/ci/pages-status.ts`](https://github.com/nsheaps/VoxAgent/blob/main/scripts/ci/pages-status.ts)), which asks the GitHub API whether Pages is enabled with the GitHub Actions source. If it is not, the job emits `::warning::` and skips the deploy, so `main` stays green until the owner enables Pages (open question Q-1). Any other API answer fails the job rather than guessing. Otherwise `actions/deploy-pages` publishes the artifact to <https://nsheaps.github.io/VoxAgent/>.

The `deploy-docs` job is skipped on PRs and a skipped reusable-workflow job does not report its check context, so it is listed in `OPTIONAL_CI_JOBS` in `scripts/ci/check-required-checks.ts`; the `docs` job is the required check for the site. There is no per-PR preview URL: Pages with the Actions source serves one site per repository (see [open questions](../../decisions/OPEN-QUESTIONS.md)).

## Code

- `src/lib/content.ts`: Markdown to page conversion and link rewriting.
- `src/lib/sidebar.ts`: sidebar groups from folder names.
- `src/lib/site.ts`: site origin and base path.
- `src/lib/links.ts`: the built-site link check.
