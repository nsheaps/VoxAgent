# Q-60: Analytics intake service

- **Status:** open
- **Needed by:** first release that exports software usage analytics (MVP builds ship without it)

## Question

Software usage analytics go to a VoxAgent-operated intake (owner, Q-10). Which service backs that intake: a hosted analytics product (which one, and in which region), or our own collector?

## Default we proceed with

Build against the vendor-neutral intake contract ([spec §3.4](../../specs/analytics-metrics-privacy.md#34-intake-contract)) and wire no vendor in the MVP. Builds ship without a compiled-in intake URL, so with `analytics.intakeUrl = default` events stay in the bounded local queue (oldest dropped at `analytics.queueMax`) and are never sent. Operators who set their own intake URL export to it.

## Context and links

- Raised in the [analytics, metrics and privacy spec §3.4](../../specs/analytics-metrics-privacy.md#34-intake-contract), following the owner's answer to [Q-10](Q-10-analytics-destination.md) (2026-11-28).
- `voxagentd` never embeds a vendor SDK. Whatever is chosen runs behind the intake endpoint, either natively (if the vendor can accept our batch format) or behind a small translating service we operate.
- Hard requirements from the spec: no cookies or device fingerprints, the client IP is not stored, events are deleted on request per `installId` (`DELETE /v1/installs/{installId}`), data stays in the region we declare, and the service accepts server-to-server events without a browser.
- Expected volume is small at first. Each session produces about 6 events (spec §3.5.4); 1,000 active installs with 5 sessions a day is about 900,000 events a month.

## Options

Prices and limits were read from each vendor's own pages on 2026-11-28. They change often; re-check before deciding. Cells marked "unverified" were not stated on the pages read.

| Option                                         | Free tier                                                                                  | Paid entry                                                                                                               | Data retention                                                                        | Regions                                                 | Self-host                                                                                                | Fit for our events                                                                                                                                                                                          |
| :--------------------------------------------- | :----------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------ | :------------------------------------------------------ | :------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [PostHog Cloud][posthog-pricing]               | 1,000,000 product-analytics events a month                                                 | $0.00005 per event from 1 to 2 M, $0.0000343 from 2 to 15 M                                                              | Plan-dependent; admins can set a custom window, deleted at a monthly cleanup [^ph-ds] | US, EU (Frankfurt) [^ph-ds]                             | Docker Compose deployment under MIT, officially unsupported, paid features Cloud-only [^ph-self]         | Server-side capture API with custom properties; strong analysis (funnels, trends). Most features, most to configure away (autocapture, replay are browser features we do not use).                          |
| [Plausible][plausible]                         | None; 30-day trial                                                                         | From $9 a month (Starter, 10k pageviews)                                                                                 | "No retention limit" on Starter                                                       | EU only (Hetzner, Germany; UpCloud, Finland) [^pl-self] | Community Edition under AGPL-3.0, community support, twice-yearly releases [^pl-gh]                      | Weak: priced by pageviews; the Events API needs a `url` and `User-Agent` and hashes IP + User-Agent for visitors [^pl-api], at most 30 custom properties. Built for websites, not app telemetry.            |
| [Umami Cloud][umami]                           | 100,000 events a month, 1 website, 6 months retention                                      | $20 a month (Pro): 1 M events, then $0.00003 per event, 2 years retention; Business $200: 10 M events, 5 years retention | 6 months (free), 2 years (Pro), 5 years (Business)                                    | Unverified                                              | Free, MIT licence                                                                                        | Moderate: simple event model, cheap, easy to self-host; fewer analysis features than PostHog. Whether its event API needs browser-like fields was not checked (unverified).                                 |
| [Mixpanel][mixpanel]                           | 1 M events a month                                                                         | Growth: first 1 M free, then 1.5 M for $100 a month (yearly billing) up to 20 M for $1,635                               | 2 years on Free and Growth; custom only on Enterprise                                 | US or EU, chosen at project creation                    | Not offered on the pricing page (unverified)                                                             | Good analysis for product events; SaaS only, no self-host fallback for operators who want the same tool.                                                                                                    |
| [Amplitude][amplitude]                         | 2 M events a month                                                                         | Plus "starts at $0" with the first 2 M events free, up to 70 M events; per-event rates not listed                        | 1 year (Free), 2 years (Plus), unlimited (Growth, Enterprise)                         | EU data center option on every plan; US default         | Not offered on the pricing page (unverified)                                                             | Good analysis; SaaS only; pricing beyond the free tier needs the vendor's estimate tool.                                                                                                                    |
| [Own OpenTelemetry Collector][otel] + database | No licence cost; we pay for hosting (unverified: depends on the host and database we pick) | Hosting only                                                                                                             | Whatever we configure                                                                 | Wherever we host it                                     | Yes: the collector is Apache-2.0 [^otel-gh]; it receives, processes and exports traces, metrics and logs | Full control and the same stack self-hosters could run; no analysis UI, so we also need a store and dashboards (for example ClickHouse plus Grafana), and we operate it. The batch format needs a receiver. |

[^ph-ds]: [PostHog data storage docs](https://posthog.com/docs/privacy/data-storage)

[^ph-self]: [PostHog self-host docs](https://posthog.com/docs/self-host)

[^pl-self]: [Plausible self-hosted page](https://plausible.io/self-hosted-web-analytics)

[^pl-gh]: [plausible/analytics on GitHub](https://github.com/plausible/analytics)

[^pl-api]: [Plausible Events API](https://plausible.io/docs/events-api)

[^otel-gh]: [open-telemetry/opentelemetry-collector on GitHub](https://github.com/open-telemetry/opentelemetry-collector)

### Qualitative comparison

- **Privacy posture.** Plausible and Umami are built around cookieless, aggregate analytics. PostHog, Mixpanel and Amplitude are full product-analytics suites built around identified users; we would send only the anonymous `installId` and must turn off IP storage and enrichment in each (whether each can drop the IP entirely was not verified). Our own collector stores exactly what we choose.
- **Lock-in.** The intake contract keeps the client vendor-neutral either way; switching vendors means changing the service behind the intake, not shipping a new VoxAgent.
- **Same tool for self-hosters.** Umami (MIT), PostHog (MIT Compose, unsupported), Plausible CE (AGPL) and the OpenTelemetry Collector can all be self-hosted, so an operator could run what we run. Mixpanel and Amplitude cannot (unverified).
- **Effort.** A hosted product needs a thin translator from our batch format; our own collector needs a translator too, plus storage, dashboards and on-call.

## What an answer unblocks

- The compiled-in intake URL for release builds and the data-flow name shown to users (`VA-PRIV-03`).
- The privacy page text naming the processor and region.

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)

[posthog-pricing]: https://posthog.com/docs/product-analytics/pricing
[plausible]: https://plausible.io/
[umami]: https://umami.is/pricing
[mixpanel]: https://mixpanel.com/pricing/
[amplitude]: https://amplitude.com/pricing
[otel]: https://opentelemetry.io/docs/collector/
