# Q-41: Service high availability

- **Status:** open
- **Needed by:** Kubernetes target (v1, `VA-DEPLOY-03`)

## Question

Must the control-plane service (`voxagentd serve`) run as several replicas for high availability, or is one replica per deployment enough?

## Default we proceed with

One replica. The service stores state in SQLite with a single writer; on Kubernetes it runs `replicas: 1` with the `Recreate` strategy. Running calls continue in their session workers during a service restart and re-attach afterwards ([decision 0013](../0013-media-plane-in-bot-worker.md)), so a restart interrupts the API and UI for seconds but not the calls.

## Context and links

- Raised in [decision 0014](../0014-service-state-store.md).
- Several replicas would need a shared database (PostgreSQL) and leader election for the session manager and timers. That adds a server to every Kubernetes install and does not fit the native app or the single-volume container (`VA-DEPLOY-01.AC1`).
- The storage package keeps a PostgreSQL backend possible if the answer is yes.

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
</content>
