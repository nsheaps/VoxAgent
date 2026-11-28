# Q-34: Docs for offline and air-gapped installs

- **Status:** open
- **Needed by:** first release

## Question

Should the service bundle the built docs site and serve it locally (for example at `/docs/`), so help links work on offline and zero-egress installs?

## Default we proceed with

No bundling. Help links in the UI and the doctor go to the `docs.baseUrl` setting, which defaults to the published site; an air-gapped operator can point it at their own mirror of the built site.

## Context and links

- Raised by [docs and onboarding spec](../../specs/docs-and-onboarding.md) (`VA-DOCS-02`, `VA-DOCS-07`, `VA-DOCS-11`).
- Opening a help link is a request from the user's browser, not from the service, so it does not break the service's zero-egress guarantee (`VA-DEPLOY-15`). Bundling would add the site (pages and search index) to every install.

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
</content>
