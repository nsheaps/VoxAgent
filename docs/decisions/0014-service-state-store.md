# 0014 — Service state store and a single writer

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking; see [Q-41](questions/Q-41-service-high-availability.md))

## Context

The specs say the service owns all state in its data directory (`VA-DEPLOY-07`, [deployment spec §2](../specs/deployment-and-service.md#2-architecture)), that a Kubernetes service restart re-attaches to running sessions from "the service's database" ([decision 0011](0011-kubernetes-session-pods.md)), that backups are consistent archives (`VA-DEPLOY-14`), and that content is encrypted at rest ([decision 0012](0012-encryption-key-management.md)). The stack research puts the local analytics event store in SQLite ([stack options §6](../research/stack-options.md#6-observability-and-product-analytics)). No document picks the store for the rest of the records, or says how many service replicas may run.

## Options considered

1. **SQLite in the data directory, one writer (chosen).** Embedded, nothing to install, works the same on native, container and Kubernetes (on a ReadWriteOnce volume), online backup API for consistent archives.
2. **PostgreSQL.** Allows several service replicas, but every native install would need a database server, which contradicts the single-binary native app and the one-volume container (`VA-DEPLOY-01.AC1`).
3. **Plain files per record.** No dependency, but no transactions for the input log and session state, and no consistent backup without stopping the service.

## Decision

Option 1.

- One SQLite database (WAL mode) in the data directory holds agents, sessions and their history, the per-session input log, transcript and chat segments, approvals and decisions, API key hashes, settings, the analytics event store and retention bookkeeping. Large content (recordings, captures) is stored as files next to it. Content columns and files are envelope-encrypted per decision 0012.
- **Exactly one `voxagentd serve` process writes it.** On Kubernetes the service Deployment runs `replicas: 1` with the `Recreate` strategy on a ReadWriteOnce volume; session pods never open the database and reach state only through the worker channel ([decision 0013](0013-media-plane-in-bot-worker.md)).
- Access goes through one storage package with forward-only migrations and a schema version the service checks at start ([deployment spec §3.1](../specs/deployment-and-service.md#31-configuration-and-data)).
- `voxagentd backup` uses SQLite's online backup plus a copy of the content files; restore requires an empty data directory (`VA-DEPLOY-14`).

## Note 2026-11-28: usage history

The analytics event store is the local usage store of the [analytics spec §3.5](../specs/analytics-metrics-privacy.md#35-local-usage-store): `usage_events`, `analytics_outbox`, `usage_metric_hourly` and `usage_deletions`, pruned hourly to `usage.retentionDays` (30 days by default, owner answer to Q-10). These tables hold no meeting content and are not envelope-encrypted. Estimated size after 30 days: about 25 MB for one heavy user and about 135 MB for 1,000 sessions a day (spec §3.5.4).

## Consequences

- No service high availability: during a service restart the API is down for seconds, while running calls continue in their workers and buffer events (decision 0013). Whether that is enough is [Q-41](questions/Q-41-service-high-availability.md).
- A PostgreSQL backend stays possible behind the same storage package if Q-41 asks for several replicas; the storage contract must not use SQLite-only SQL outside that package.
- The service runtime needs an SQLite driver available in compiled binaries (Bun's built-in driver, or a Node driver if decision 0004 changes); this is covered by spike S1.
