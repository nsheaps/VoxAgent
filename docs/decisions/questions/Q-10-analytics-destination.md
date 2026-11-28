# Q-10: Where default-on analytics goes

- **Status:** answered
- **Needed by:** analytics spec
- **Date answered:** 2026-11-28
- **Answer:** Owner's words: "Q10, software usage analytics will go to our intake, we'll need to decide on a service, probably a hosted one. User/enterprise usage analytics Prometheus + sqlite for now with 30d of history". Reading: product (software usage) analytics go to the project's own intake endpoint, whose backing service is still to be chosen (probably hosted); in-app user and enterprise usage analytics use Prometheus plus SQLite with 30 days of history for now (owner, 2026-11-28). A follow-up question on the hosted intake service is to be added by a spec PR.

## Question

Where does default-on analytics go for non-enterprise users: a project-run collector, or nowhere until the user configures one? A project-run collector means data leaves the machine by default.

## Default we proceed with

Events are recorded locally (shown to the user) and sent nowhere until a destination is configured.

## Context and links

- Cited by [analytics, metrics and privacy](../../specs/analytics-metrics-privacy.md).
- Decision: [observability and analytics](../0008-observability-and-analytics.md).
- Related: [Q-11](Q-11-enterprise-definition.md), [Q-28](Q-28-single-or-multi-user.md).

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
