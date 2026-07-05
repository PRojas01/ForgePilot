# tool-discovery

Autonomous loop that continuously enriches the ForgePilot catalog by scanning
external registries for new industrial tools, protocol libraries, and MCP
servers.

## How it works

1. **Scan** — every 24h it queries four sources:
   - **npm Registry** and **GitHub search** with industrial-domain queries
     (OPC UA, Modbus, MQTT, S7, SCADA, IIoT, MCP servers, BACnet, EtherNet/IP)
   - **PyPI watchlist** — live metadata for curated industrial Python packages
     (pycomm3, pyads, bacpypes3, python-can, cpppo, Sparkplug B, …)
   - **Industrial Standards Registry** — curated offline list of IEC/ISA/ISO/OPC
     standards (IEC 61131-3, ISA-95, IEC 62443, Sparkplug B, FOCAS, …)
2. **Score** — each result is scored 0–1 by domain relevance (50%),
   popularity (25%), recency (15%), and permissive license (10%).
3. **Dedupe** — results already in `components/`, previously seen, or
   rejected are dropped.
4. **Queue** — surviving candidates land in `.forgepilot/discovery/candidates/`
   with a human-readable summary in `.forgepilot/discovery/report.md`.
5. **Human review** — nothing is auto-installed. A maintainer runs:

```bash
forgepilot discover review          # list pending candidates
forgepilot discover approve <id>    # scaffold components/<cat>/<name> (status: draft)
forgepilot discover reject <id>     # discard permanently
```

Approval scaffolds a draft component with a `component.json` provenance
manifest and an integration checklist — the actual adapter code is written by
a maintainer afterward.

## Usage

```bash
forgepilot start tool-discovery --watch   # continuous mode
forgepilot discover                       # one-shot manual scan
```

## Safety

- `auto_install` is `false` by design and there is no code path that installs
  or executes discovered code automatically.
- License and provenance are recorded in `component.json` for every approval.
- GitHub search is used unauthenticated (rate limit ~10 req/min), which the
  24h interval respects with wide margin.
