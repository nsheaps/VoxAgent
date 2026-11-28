# Deployment views

Where the [containers](containers.md) run on each target of the [deployment spec](../specs/deployment-and-service.md). Every target runs the same `voxagentd serve` and `voxagentd worker` process types (deployment spec §2, rule 2); what changes is who starts them, where state lives and which OS features exist. The service reports the difference in `/v1/version` `features` (`VA-DEPLOY-08.AC2`).

| Target                                              | Tier | Starts the service                                               | Workers                          | Master key ([decision 0012](../decisions/0012-encryption-key-management.md)) |
| :-------------------------------------------------- | :--- | :--------------------------------------------------------------- | :------------------------------- | :--------------------------------------------------------------------------- |
| [Native macOS and Linux](#1-native-macos-and-linux) | MVP  | launchd LaunchAgent (LaunchDaemon opt-in, v1), systemd user unit | Child processes of the service   | OS key store (key file in macOS daemon mode)                                 |
| [Container and Compose](#2-container-and-compose)   | MVP  | Container runtime                                                | Child processes in the container | Key file on the volume or a mounted secret                                   |
| [Kubernetes](#3-kubernetes)                         | v1   | Deployment                                                       | One pod per session              | Kubernetes Secret mounted as a key file                                      |

## 1. Native macOS and Linux

```mermaid
flowchart TB
  subgraph Host["User's Mac or Linux machine"]
    subgraph OSM["OS service manager"]
      la["launchd LaunchAgent (macOS, at login; LaunchDaemon at boot, v1)<br/>systemd user unit (Linux, linger for boot)<br/>VA-DEPLOY-04, VA-DEPLOY-05, VA-DEPLOY-19"]
    end
    subgraph App["VoxAgent app bundle or package"]
      tray["Tray and desktop window (Tauri)<br/>VA-DEPLOY-06, VA-DEPLOY-07, VA-DEPLOY-09"]
      svc["voxagentd serve on 127.0.0.1:7316<br/>VA-DEPLOY-08, VA-AGENT-17"]
      w1["voxagentd worker, session 1<br/>browser, own virtual audio<br/>VA-DEPLOY-10"]
      w2["voxagentd worker, session n<br/>VA-DEPLOY-10"]
      helper["OS speech helper<br/>macOS speech or espeak-ng<br/>VA-VOICE-03, VA-VOICE-08"]
    end
    cli["voxagent CLI: mcp shim, setup, doctor<br/>VA-AGENT-07, VA-DOCS-02"]
    harn["Agent harness<br/>VA-AGENT-01, VA-AGENT-02"]
    kc[("OS key store: master key<br/>VA-PRIV-06")]
    data[("Config and data directories<br/>operator token, SQLite, models, logs<br/>VA-DEPLOY-14")]
    br["Local browser<br/>VA-DEPLOY-08"]
  end
  plat["Meeting platform<br/>VA-JOIN-01"]
  la -- "starts, restarts after crash" --> svc
  la -- "starts with the service registration" --> tray
  tray -- "HTTP, operator token" --> svc
  br -- "HTTP, operator token" --> svc
  harn -- "stdio" --> cli
  cli -- "MCP, agent token" --> svc
  svc -- "child processes, worker channel" --> w1
  svc --> w2
  w1 --> helper
  svc --> data
  svc --> kc
  w1 -- "HTTPS, WebRTC" --> plat
  w2 --> plat
```

| Node                        | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                         | Requirements                                       |
| :-------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------- |
| OS service manager          | macOS: a per-user LaunchAgent registered from the signed bundle or by `brew services`, started at login (Q-15); from v1 an opt-in LaunchDaemon at boot running as `_voxagent`, whose tray is a per-user login item ([deployment spec §3.4](../specs/deployment-and-service.md#34-macos-service-modes)). Linux: a systemd user unit, at boot with `voxagentd enable-boot` (lingering). Restart within 5 s, stop after 5 crashes in 10 minutes. | `VA-DEPLOY-04`, `VA-DEPLOY-05`, `VA-DEPLOY-19`     |
| Tray and desktop window     | One Tauri app ([decision 0003](../decisions/0003-service-and-desktop-shell.md), Q-16); a client of the service only. On Linux desktops without a tray host, a launcher entry and notifications instead.                                                                                                                                                                                                                                       | `VA-DEPLOY-05.AC3`, `VA-DEPLOY-06`, `VA-DEPLOY-07` |
| `voxagentd serve`           | Listens on loopback only by default; serves the web UI to the local browser.                                                                                                                                                                                                                                                                                                                                                                  | `VA-DEPLOY-08`, `VA-AGENT-17`                      |
| `voxagentd worker`          | One per session, a child of the service; each has its own virtual audio devices and never uses the host's microphone or speakers. A service stop ends sessions with `service_stopping` or `service_restarted`.                                                                                                                                                                                                                                | `VA-DEPLOY-10`, `VA-JOIN-15`                       |
| OS speech helper            | Small native helpers for machine STT and TTS, run as subprocesses of the worker; on macOS inside the signed bundle.                                                                                                                                                                                                                                                                                                                           | `VA-VOICE-03`, `VA-VOICE-08`                       |
| `voxagent` CLI              | The stdio MCP shim, harness setup and the doctor; reads the operator token from the config directory.                                                                                                                                                                                                                                                                                                                                         | `VA-AGENT-07`, `VA-DOCS-02`                        |
| Config and data directories | Platform paths of [deployment spec §3.1](../specs/deployment-and-service.md#31-configuration-and-data); the SQLite store of [decision 0014](../decisions/0014-service-state-store.md); downloaded models (after opt-in, Q-20).                                                                                                                                                                                                                | `VA-DEPLOY-14`, `VA-PRIV-06`                       |

## 2. Container and Compose

```mermaid
flowchart TB
  subgraph DH["Docker host"]
    subgraph C["Container ghcr.io/nsheaps/voxagent, non-root<br/>VA-DEPLOY-01, VA-DEPLOY-11"]
      svc["voxagentd serve on 0.0.0.0:7316<br/>HEALTHCHECK /health<br/>VA-DEPLOY-01, VA-DEPLOY-12"]
      w["voxagentd worker per session<br/>Chromium, machine TTS<br/>VA-DEPLOY-10"]
    end
    vol[("Volume /data<br/>config, operator token, SQLite, models, logs, master key file<br/>VA-DEPLOY-01, VA-PRIV-06")]
    subgraph LV["Profile local-voice<br/>VA-DEPLOY-02"]
      sp["Local speech server, STT and TTS<br/>VA-VOICE-03, VA-VOICE-08"]
    end
    subgraph MP["Profile metrics<br/>VA-DEPLOY-02"]
      prom["Prometheus<br/>VA-OBS-05"]
      graf["Grafana<br/>VA-OBS-06"]
    end
    rp["Reverse proxy with TLS, optional<br/>VA-DEPLOY-08"]
  end
  user["Operator browser<br/>VA-DEPLOY-08"]
  harn["Agent harness, same host or remote<br/>VA-AGENT-05, VA-AGENT-17"]
  plat["Meeting platform<br/>VA-JOIN-01"]
  svc -- "child processes, worker channel" --> w
  svc --- vol
  w -- "local HTTP" --> sp
  prom -- "scrape /metrics with read_only key" --> svc
  graf --> prom
  user -- "HTTPS" --> rp
  rp --> svc
  harn -- "MCP or HTTP, API key" --> rp
  w -- "HTTPS, WebRTC" --> plat
```

| Node                     | Notes                                                                                                                                                                                                                                             | Requirements                                     |
| :----------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------- |
| VoxAgent container       | One multi-arch image (amd64, arm64 in v1) running `voxagentd serve` as a non-root user with workers as child processes; contains Chromium and the machine TTS, no speech models. `--shm-size=1g`.                                                 | `VA-DEPLOY-01`, `VA-DEPLOY-10`, `VA-DEPLOY-11`   |
| Volume `/data`           | The only writable path: config, operator token, SQLite, downloaded models, logs. Without `VOXAGENT_MASTER_KEY_FILE` the generated master key also sits here, and the doctor warns.                                                                | `VA-DEPLOY-01`, `VA-DEPLOY-14`, `VA-PRIV-06`     |
| Profile `local-voice`    | Adds a shared local speech server the workers call over the Compose network; with analytics off the self-test makes no external connection except to the meeting platform ([Q-40](../decisions/questions/Q-40-local-speech-engine-placement.md)). | `VA-DEPLOY-02.AC4`, `VA-VOICE-03`, `VA-VOICE-08` |
| Profile `metrics`        | Prometheus scraping `/metrics` and Grafana dashboards for the latency histograms.                                                                                                                                                                 | `VA-DEPLOY-02`, `VA-OBS-05`, `VA-OBS-06`         |
| Reverse proxy (optional) | TLS in front of the service when it is reachable beyond the host; every non-loopback request needs an API key.                                                                                                                                    | `VA-DEPLOY-08.AC3`, `VA-AGENT-17`                |

## 3. Kubernetes

[Decision 0011](../decisions/0011-kubernetes-session-pods.md): the service creates one pod per session through the Kubernetes API, with a per-session NetworkPolicy. [Decision 0014](../decisions/0014-service-state-store.md): one service replica owns the database ([Q-41](../decisions/questions/Q-41-service-high-availability.md)).

```mermaid
flowchart TB
  subgraph NS["Namespace voxagent (Helm chart, namespace-scoped RBAC)<br/>VA-DEPLOY-03"]
    subgraph Dep["Deployment voxagentd: replicas 1, strategy Recreate"]
      svc["Pod: voxagentd serve<br/>VA-DEPLOY-03, VA-DEPLOY-12"]
    end
    sa["ServiceAccount and Role:<br/>pods and networkpolicies in this namespace<br/>VA-DEPLOY-03.AC1"]
    pvc[("PersistentVolumeClaim RWO /data<br/>VA-DEPLOY-14")]
    sec[("Secret: master key file<br/>VA-PRIV-06")]
    ksvc["Service voxagentd :7316<br/>VA-DEPLOY-08"]
    ing["Ingress with TLS, optional<br/>VA-DEPLOY-08"]
    subgraph SP["Session pods, one per session"]
      p1["Pod: voxagentd worker<br/>label voxagent session id<br/>VA-DEPLOY-03.AC2, VA-DEPLOY-10"]
    end
    np["NetworkPolicy per session pod:<br/>egress to platform, providers, service only<br/>VA-DEPLOY-03.AC3"]
    spd["Speech server Deployment, optional<br/>VA-VOICE-03, VA-VOICE-08"]
  end
  prom["Operator Prometheus<br/>VA-OBS-05"]
  plat["Meeting platform<br/>VA-JOIN-01"]
  rsp["Remote speech providers<br/>VA-VOICE-03"]
  harn["Agent harness<br/>VA-AGENT-05"]
  svc --- pvc
  svc --- sec
  svc -. "uses" .-> sa
  svc -- "creates, watches, deletes" --> p1
  svc -- "creates" --> np
  np -. "applies to" .-> p1
  p1 -- "worker channel" --> ksvc
  ksvc --> svc
  ing --> ksvc
  harn -- "MCP or HTTP, API key" --> ing
  p1 -- "HTTPS, WebRTC" --> plat
  p1 -. "if configured" .-> rsp
  p1 -. "if configured" .-> spd
  prom -- "scrape /metrics" --> ksvc
```

| Node                             | Notes                                                                                                                                                                                                                                                          | Requirements                           |
| :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------- |
| Deployment `voxagentd`           | `replicas: 1`, `Recreate`, so two processes never write the database; readiness from `/v1/health/ready`, liveness from `/health`.                                                                                                                              | `VA-DEPLOY-03.AC1`, `VA-DEPLOY-12`     |
| ServiceAccount and Role          | Create, watch and delete Pods and NetworkPolicies in its own namespace only; no cluster-wide permissions.                                                                                                                                                      | `VA-DEPLOY-03.AC1`                     |
| PersistentVolumeClaim and Secret | `/data` on a ReadWriteOnce volume; the master key from a Secret mounted as `VOXAGENT_MASTER_KEY_FILE`.                                                                                                                                                         | `VA-DEPLOY-14`, `VA-PRIV-06`           |
| Session pod                      | Same image in worker mode, labelled with the session id; connects back over the worker channel. Deleting it fails only that session with `worker_crashed`; a service restart re-attaches to it ([runtime view 4](runtime.md#4-service-restart-during-a-call)). | `VA-DEPLOY-03.AC2`, `VA-DEPLOY-03.AC4` |
| NetworkPolicy per session        | Egress only to the meeting platform, the session's configured providers and the service. CNIs without FQDN policies get an IP allow-list or a documented egress proxy (decision 0011).                                                                         | `VA-DEPLOY-03.AC3`, `VA-DEPLOY-15`     |
| Speech server (optional)         | A shared local speech server for the namespace, if the operator chooses it over in-worker models ([Q-40](../decisions/questions/Q-40-local-speech-engine-placement.md)).                                                                                       | `VA-VOICE-03`, `VA-VOICE-08`           |
| Service and Ingress              | The API, MCP and UI for operators and remote harnesses; the worker channel uses the in-cluster Service.                                                                                                                                                        | `VA-DEPLOY-08`, `VA-AGENT-17`          |
