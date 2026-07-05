# ForgePilot Architecture

## System Overview

ForgePilot is an industrial edge intelligence platform that bridges operational
technology (OT) — PLCs, sensors, SCADA — with modern IT infrastructure via a
modular, event-driven engine. It provides a unified runtime for data collection,
protocol translation, real-time analytics, and secure cloud connectivity across
factory floor environments.

The platform is organised into four architectural layers:

1. **Protocol Adapters** — language-specific templates (Python, Java, Rust,
   JavaScript) that implement industrial protocol clients (OPC UA, Modbus TCP,
   MQTT, S7).
2. **Edge Gateway** — the central orchestrator that manages data routing,
   caching, buffering, and protocol bridging.
3. **Plugin System** — hooks and lifecycle callbacks that allow custom
   transformation, filtering, and analytics to be injected without modifying
   core components.
4. **MCP Integration** — the Model Context Protocol layer that enables LLM-based
   agents to interact with live industrial data, issue commands, and participate
   in control loops.

## Component Model

ForgePilot components follow a uniform lifecycle:

```
                  ┌──────────────┐
                  │  Component   │
                  │  Registry    │
                  └──────┬───────┘
                         │ register
                  ┌──────▼───────┐
                  │   Component  │
                  │   Instance   │
                  └──────┬───────┘
                         │
          ┌──────────────┼──────────────┐
          │              │              │
   ┌──────▼──────┐ ┌─────▼──────┐ ┌─────▼──────┐
   │   Source    │ │  Processor │ │   Sink     │
   │ (OPC/Modbus)│ │ (filter/   │ │ (MQTT/DB/  │
   │            │ │  transform) │ │  Cloud)    │
   └─────────────┘ └────────────┘ └────────────┘
```

Each component implements a minimal interface:

- `init(config)` — one-time setup
- `start()` — begin data flow
- `stop()` — graceful teardown
- `status()` — health check

## MCP Protocol Integration

ForgePilot implements the Model Context Protocol (MCP) to expose industrial
data and control surfaces to AI agents. The MCP integration is built around
three primitives:

### Resources
- `forgepilot://{site}/tags` — list all configured process tags
- `forgepilot://{site}/tag/{name}` — live value of a single tag
- `forgepilot://{site}/oee` — current OEE metrics

### Tools
- `read_tag(tag_name)` — read a PLC tag in real-time
- `write_tag(tag_name, value)` — write to a PLS coil or register
- `acknowledge_alarm(alarm_id)` — acknowledge a SCADA alarm
- `shift_report(start, end)` — generate a production shift report

### Prompts
- `oee_analysis` — prompt template for LLM-driven OEE root-cause analysis
- `alarm_summary` — summarise recent alarm history
- `shift_handoff` — generate shift handoff notes

MCP over WebSocket runs on port 8090 and is secured via API tokens.

## Hook Lifecycle

The hook system allows custom code to run at predefined points in the data flow.
Hooks are registered at component initialisation and executed synchronously
(or asynchronously for long-running operations).

```
 Data In ──► PreRead Hook ──► Read ──► PostRead Hook ──► Transform ──► PreWrite Hook ──► Write ──► PostWrite Hook
                │                          │                       │                          │
                ▼                          ▼                       ▼                          ▼
          validate/                log/annotate              enrich/                  archive/notify
          filter                                              normalise
```

Hook types:

| Hook Point     | Trigger                     | Typical Use                  |
|----------------|-----------------------------|------------------------------|
| `pre_read`     | Before protocol read        | Validate parameters, auth    |
| `post_read`    | After raw data received     | Logging, anomaly detection   |
| `pre_transform`| Before data transformation | Unit conversion, scaling     |
| `post_transform`| After transformation       | Enrichment with external DB  |
| `pre_write`    | Before writing to sink      | Masking, aggregation check   |
| `post_write`   | After write completes       | Alerting, audit trail        |

## Loop Engine

The loop engine is a lightweight runtime that orchestrates periodic execution
of data collection, processing, and publishing cycles. It supports:

- **Fixed-rate polling** — reads at a constant interval (e.g., every second)
- **Trigger-based execution** — fires on data change or external event
- **Backpressure management** — buffers data when sinks are slow and
  drops old entries when the buffer overflows
- **Watchdog timer** — kills hung cycles and restarts the component

Each loop cycle follows this sequence:

1. Acquire cycle permit (rate-limiter)
2. Execute pre-read hooks
3. Read from source adapters
4. Execute post-read hooks
5. Execute transformation pipeline
6. Execute pre-write hooks
7. Write to sink adapters
8. Execute post-write hooks
9. Publish telemetry on cycle duration
10. Release cycle permit

## Security Model

ForgePilot follows a defence-in-depth approach suitable for production
industrial environments:

### Authentication
- **OPC UA**: X.509 certificate exchange or user/password
- **MQTT**: username/password with client certificate support
- **MCP**: API tokens (JWT-based) scoped to read/write/admin roles
- **Edge API**: OAuth2 device flow with refresh tokens

### Authorisation
- Role-based access control (RBAC): operator, engineer, admin, agent
- Tag-level read/write permissions
- Network egress rules enforced at the OS firewall level

### Transport Security
- OPC UA: signing/encryption via certificate store
- MQTT: TLS 1.3 with mutual TLS
- MCP: WSS (WebSocket over TLS)
- InfluxDB: HTTPS with token auth

### Secure Boot & Attestation
- On supported hardware, TPM-backed key storage
- Measured boot verifies ForgePilot binary integrity
- Remote attestation via MCP `verify_identity` tool

### Audit
- All tag writes are logged with user/agent identity and timestamp
- Configuration changes are versioned
- Logs are shipped to a central SIEM via syslog or MQTT

---

*ForgePilot is designed to be deployed on ARM64 or x86_64 edge gateways running
Linux (Debian/Rocky), with containerised deployment via Docker or Podman.*
