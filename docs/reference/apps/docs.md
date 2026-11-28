# `@voxagent/docs`

The documentation site: Astro Starlight rendering the repository's `docs/` folder.

| Field      | Value                                                                   |
| ---------- | ----------------------------------------------------------------------- |
| Path       | `apps/docs/`                                                            |
| Licence    | GPL-3.0-only (the repository licence)                                   |
| Nx tags    | `scope:docs`, `platform:web`                                            |
| Depends on | no workspace packages                                                   |
| Status     | Builds and link-checks locally; publishing is a separate workflow (Q-1) |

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
- `mise run build`: includes this workspace; the link check is part of it.
- `mise exec -- bun run test:unit apps/docs`: unit tests for the converters and the link checker.

## Code

- `src/lib/content.ts`: Markdown to page conversion and link rewriting.
- `src/lib/sidebar.ts`: sidebar groups from folder names.
- `src/lib/site.ts`: site origin and base path.
- `src/lib/links.ts`: the built-site link check.
