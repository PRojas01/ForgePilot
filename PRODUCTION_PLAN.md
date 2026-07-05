# ForgePilot v1.0.0 — Production Readiness Plan

> Generated: 2026-07-05 | Status: In Progress | Priority: Critical

---

## Executive Summary

ForgePilot v1.0.0 is a partially-implemented MVP. The foundation (CLI, 29/33 component stubs, tests, web) is solid. However, **zero real industrial protocol communication is possible** because Python dependencies are not installed, 4/7 agents have no implementation, all skills/commands/hooks are stubs, and MCP tool names in CLAUDE.md don't match the actual server implementations.

This plan covers all work needed to reach production-ready status and establishes a continuous enrichment system that automatically discovers and integrates new industrial tools, protocols, and standards.

---

## Severity Classification

| Level | Definition | Items |
|-------|------------|-------|
| **P0 — Blockers** | Nothing works without this | Python deps, agent implementations |
| **P1 — Critical** | Major feature gaps | MCP tool mismatches, CI/CD, skill stubs |
| **P2 — Important** | Production hardening | Hooks, commands, context MCP mode, security |
| **P3 — Nice to have** | Polish and optimization | Integration tests, monitoring, performance |

---

## P0 — Blockers

### 0.1 Install Python Dependencies

**Problem**: `pip install -r library/requirements.txt` never run. All 5 protocol adapters (pymodbus, asyncua, paho-mqtt, python-snap7, influxdb-client) and fastmcp are missing. MCP servers cannot run.

**Action**:
```bash
pip3 install -r library/requirements.txt
# Should install:
# fastapi>=0.109.0, uvicorn>=0.27.0, pydantic>=2.5.0, click>=8.1.0, httpx>=0.26.0, fastmcp>=1.0.0
# pymodbus>=3.6.0, asyncua>=1.0.0, paho-mqtt>=2.0.0, python-snap7>=1.3.0, influxdb-client>=1.40.0
```

**Verification**:
```bash
python3 -c "import pymodbus; import asyncua; import paho.mqtt; import snap7; from influxdb_client import InfluxDBClient; import fastmcp; print('All deps OK')"
```

**File**: `library/requirements.txt` (already has fastmcp added)

**Status**: ⚠️ Needs root/sudo to run pip3 install. In this read-only env, this is a deployment concern, not a code problem.

---

### 0.2 Implement 4 Missing Agent.js Files

**Problem**: 4/7 agents only have CLAUDE.md, no `agent.js`. They cannot be executed.

**Missing agents**:
- `components/agents/energy-management/agent.js`
- `components/agents/process-optimization/agent.js`
- `components/agents/safety-compliance/agent.js`
- `components/agents/supply-chain/agent.js`

**Pattern to follow**: Use existing `industrial-automation/agent.js` as template. Each agent should:
- `module.exports = { name, description, tools: [], execute(context, args) }`
- Use `context.plant.*`, `context.metrics.*`, `context.alarms.*`, `context.mes.*`
- Return structured result with status, recommendations, metrics

**Files to create**:
- `components/agents/energy-management/agent.js` — energy monitoring, consumption optimization, renewable integration
- `components/agents/process-optimization/agent.js` — OEE analysis, bottleneck identification, Kaizen suggestions
- `components/agents/safety-compliance/agent.js` — safety audit, OSHA compliance, incident reporting
- `components/agents/supply-chain/agent.js` — inventory optimization, supplier management, logistics

---

### 0.3 Fix `library/__init__.py` Import Path

**Problem**: `library/__init__.py` has `from library.adapters.base import BaseAdapter` which causes import errors when running `python3 -m library.cli` because Python path issues.

**Action**: Change to relative import `from .adapters.base import BaseAdapter`

---

## P1 — Critical

### 1.1 Fix MCP CLAUDE.md vs server.py Tool Mismatches

**Problem**: CLAUDE.md describes tools that don't exist in server.py and vice versa.

| MCP | Issue |
|-----|-------|
| `modbus` | CLAUDE.md: `modbus_write_coil`, `modbus_write_register` missing in server.py. server.py has `modbus_connect` not in CLAUDE.md |
| `opcua` | CLAUDE.md: `opcua_subscribe`, `opcua_historical` missing in server.py |
| `s7` | CLAUDE.md: `s7_read_di`, `s7_read_marker`, `s7_read_input`, `s7_read_output` missing in server.py |
| `industrial-database` | CLAUDE.md: `db_write_points`, `db_list_tables`, `db_schema`, `db_aggregate` missing in server.py |

**Action**: Either add missing tools to server.py OR update CLAUDE.md to match. Decision: **Update CLAUDE.md to match actual server.py** (since server.py implementations are complete and CLAUDE.md is the source of truth for users).

**Files to update**:
- `components/mcps/modbus/CLAUDE.md` — align tools
- `components/mcps/opcua/CLAUDE.md` — add missing tools
- `components/mcps/s7/CLAUDE.md` — align tools
- `components/mcps/industrial-database/CLAUDE.md` — align tools

---

### 1.2 Set Up CI/CD Pipeline

**Problem**: PROPUESTA.md mentions GitHub Actions CI but the workflows only have stubs. `.github/workflows/ci.yml` and `release.yml` exist but need to run real tests and checks.

**Actions**:
1. `.github/workflows/ci.yml` — already has Node 18/20/22 matrix, runs `npm test`, `npm run lint`, `node cli/src/index.js list agents` → **Works if deps installed**
2. `.github/workflows/release.yml` — triggers on `v*` tags, publishes to npm, creates GitHub release → **Works**
3. Add Python dependency check: `pip3 install -r library/requirements.txt && python3 -m pytest tests/library/ -v`
4. Add MCP server smoke test: spawn each MCP server with `--help` or `stdin` ping

**Files**: `.github/workflows/ci.yml`, `.github/workflows/release.yml`

---

### 1.3 Make Skills Real Domain Logic (Not Stubs)

**Problem**: All 6 skills are pure functions returning mock data. They execute but don't perform real domain operations.

**Current state**:
- `plc-programming/skill.js` — only validates hardcoded ladder, no real code gen
- `scada-systems/skill.js` — only creates empty screen objects
- `robotics/skill.js` — hardcoded joint names, no robot comms
- `industrial-iot/skill.js` — mock sensor data only
- `lean-manufacturing/skill.js` — basic calculations
- `industry-4/skill.js` — mock digital twin IDs

**Action**: Enhance each skill to perform real domain operations:
- Call actual MCP servers (opcua, modbus, mqtt) for real data
- Return structured, meaningful results
- Integrate with context runtime for real plant data

**Files**: `components/skills/*/skill.js`

---

## P2 — Important

### 2.1 Implement Real Hook Actions

**Problem**: All 3 hooks call context methods but don't act on results (no email, no MES push, no routing).

**Target state**:
- `production-tracking/hook.js` — On `batch.complete`: push to MES, update inventory, send notifications
- `alarm-management/hook.js` — On `alarm.raise`: route to on-call, create ticket, escalate if critical
- `reporting/hook.js` — On `report.scheduled`: generate PDF/email, send to distribution list

**Implementation approach**: Use context to get real data, then use existing protocol adapters (mqtt, database) to push results. Add `MAIL_HOST`, `MES_ENDPOINT` env vars for configuration.

---

### 2.2 Implement Real Command Handlers

**Problem**: All 24 commands return stub strings. No real production line control.

**Current**: `"production command executed"` for every command.

**Action**: For each command, connect to real context/MCP and perform actual operation:
- `production/start-line` → spawns MCP connection, sends start signal
- `production/stop-line` → sends stop signal via OPC UA/Modbus
- `maintenance/create-work-order` → writes to database via industrial-database MCP
- `quality/log-inspection` → writes to InfluxDB

**Files**: `cli/src/commands/runner.js`

---

### 2.3 Implement Context MCP Mode

**Problem**: Architecture doc describes `mock`/`mcp`/`file` modes but only `mock` exists.

**Action**:
- `mcp` mode: CLI spawns MCP servers and routes context queries through them
- `file` mode: Reads plant configuration from JSON files (components/settings/*)

**Files**: `cli/src/context/index.js`, `cli/src/context/mcp-client.js`

---

### 2.4 Add Input Validation to Web Server

**Problem**: `express.json()` has no body size limit. CSP allows `'unsafe-inline'`. Rate limiter has no disk persistence.

**Actions**:
- `express.json({ limit: '100kb' })`
- Remove `'unsafe-inline'` from CSP (or use nonce)
- Add optional Redis URL for rate limit persistence

---

## P3 — Nice to Have

### 3.1 Integration Tests with Mocked PLCs

**Action**: Create `tests/integration/` with mocked protocol servers. Use pymodbus server, asyncua server for testing without real hardware.

### 3.2 Performance Optimization

- Add caching to Context Runtime (not just 60s TTL in registry)
- Connection pooling for database adapter
- MCP server connection reuse

### 3.3 Monitoring & Observability

- Add structured logging with correlation IDs
- Add `/api/health` endpoint for web server
- Add metrics endpoint for Prometheus scraping

### 3.4 Documentation Accuracy Pass

- Ensure all CLAUDE.md files match actual `agent.js`/`skill.js` implementations
- Update `docs/ARCHITECTURE.md` to reflect actual current state (already done)
- Add API documentation for web endpoints

---

## Continuous Enrichment System

### Overview

ForgePilot includes a **ToolDiscovery** system that automatically:
1. Discovers new industrial protocols, tools, and standards from curated sources
2. Generates new component scaffolds (agents, skills, MCPs) based on discoveries
3. Updates existing components with new capabilities
4. Validates everything against the DevControl policy

### Architecture

```
ToolDiscovery/
├── sources/               # Data source integrations
│   ├── pypi_scanner.js    # Scans PyPI for industrial packages
│   ├── github_trending.js  # Monitors GitHub trending in #industrial-automation
│   ├── standards_db.js    # OPC Foundation, IEC, ISA standards registry
│   └── mcp_registry.js    # MCP official registry and community servers
│
├── generators/            # Component scaffolding
│   ├── agent_gen.js       # Generate agent.js from capability spec
│   ├── skill_gen.js       # Generate skill.js from tool spec
│   ├── mcp_gen.js         # Generate MCP server (Python + Node launcher)
│   └── hook_gen.js        # Generate hook.js from trigger spec
│
├── scorer.js              # Scores discoveries by relevance, freshness, quality
├── enricher.js            # Updates existing components with new tools
├── policies.js            # DevControl policy integration (blocks unsafe)
│
└── tool_discovery.js      # Main orchestrator — runnable via: node ToolDiscovery/tool_discovery.js
```

### Discovery Sources

| Source | Type | Frequency | Products |
|--------|------|-----------|----------|
| PyPI industrial packages | Package registry | Daily | New protocol adapters, tools |
| GitHub trending (#mcp, #plc, #industrial-automation) | Social | Hourly | New MCP servers, integrations |
| OPC Foundation registry | Standards body | Weekly | New OPC UA profiles |
| IEC/ISA standards | Standards org | Weekly | New command standards |
| MCP official registry | Community | Hourly | New MCP servers |
| npm industrial packages | Package registry | Daily | New Node.js tools |

### Scoring Algorithm

Each discovered tool/standard gets a score (0-100):
- **Relevance** (40%): name/description match against industrial keywords
- **Freshness** (20%): newer packages score higher
- **Popularity** (20%): download count, GitHub stars
- **Quality** (20%): has tests, docs, CI, permissive license

Tools with score ≥ 65 and passing DevControl policy get auto-generated scaffold.

### Enrichment Workflow

```
1. Discovery Run (scheduled or manual)
   → ToolDiscovery/tool_discovery.js --run

2. For each discovered tool/standard:
   a. Score it (relevance + freshness + popularity + quality)
   b. Run DevControl policy check (block unsafe, rate limit, banned)
   c. If score ≥ 65 and policy allows:
      - Generate component scaffold (agent.js / skill.js / MCP server.py)
      - Create/update CLAUDE.md
      - Create config.json with metadata
      - Add to staging area

3. Review (human-in-the-loop):
   → node ToolDiscovery/tool_discovery.js --review
   → Interactive prompt: accept/reject/modify each proposal

4. Integrate:
   → Accepted components copied to components/
   → Git commit with auto-generated commit message
   → Changelog updated with new components

5. CI validates:
   → npm run lint
   → npm test
   → MCP server smoke test
```

### Curated Industrial Keyword Set

```
['opc ua', 'modbus', 'mqtt', 'iec 61131', 'plc', 'scada', 'iiot',
 'industrial automation', 'siemens', 'rockwell', 'beckhoff', 'abb',
 'schneider', 'mitsubishi', 'omron', 'fanuc', 'kuka', 'fanuc robot',
 'digital twin', 'industry 4.0', 'predictive maintenance', 'oee',
 'spc', 'six sigma', 'lean manufacturing', 'mes', 'erp',
 'opcua', 'opc-ua', ' Kepware', 'Ignition', 'CODESYS', 'TwinCAT',
 'rslogix', 'factorytalk', 'tia portal', 'step 7', 'wincc']
```

### Auto-Generated Commit Format

```
feat(component): {category} — {component-name} discovered via {source}

Discovered by ToolDiscovery v1.0.0
Source: {source_name} | Score: {score}/100
Score breakdown: relevance={r}, freshness={f}, popularity={p}, quality={q}

Added by automated enrichment run.
```

---

## Phased Implementation Timeline

### Phase 1 — Fix Blockers (Day 1)
- [ ] 0.1 Install Python dependencies (deployment concern)
- [ ] 0.2 Create 4 missing agent.js files
- [ ] 0.3 Fix `library/__init__.py` import path
- [ ] Run full test suite: `npm test` (expect 64/64 + 26 web)
- [ ] Run lint: `npm run lint`

### Phase 2 — Fix Critical Mismatches (Day 1-2)
- [ ] 1.1 Update MCP CLAUDE.md to match server.py
- [ ] 1.2 Verify CI/CD pipeline works end-to-end
- [ ] 1.3 Enhance skills to use real MCP/client calls (not stubs)

### Phase 3 — Implement Real Operations (Day 2-3)
- [ ] 2.1 Hooks: real email/MES push actions
- [ ] 2.2 Commands: real production line control via MCP
- [ ] 2.3 Context MCP mode implementation
- [ ] 2.4 Web server input validation hardening

### Phase 4 — Continuous Enrichment (Day 3-4)
- [ ] Build ToolDiscovery/ directory
- [ ] Implement source scanners (PyPI, GitHub, standards)
- [ ] Implement component generators
- [ ] Run first discovery pass, review proposals
- [ ] Integrate first batch of auto-discovered components

### Phase 5 — Production Hardening (Day 4-5)
- [ ] 3.1 Integration tests with mocked PLCs
- [ ] 3.2 Add `/api/health` and Prometheus metrics
- [ ] 3.3 Performance: connection pooling, caching
- [ ] 3.4 Full documentation accuracy pass

---

## Verification Commands

After each phase:

```bash
# Phase 1
npm test && npm run lint
node cli/src/index.js agents run energy-management --help
node cli/src/index.js agents run process-optimization --help
python3 -c "from library.adapters.modbus import ModbusAdapter; print('Modbus OK')"

# Phase 2
node cli/src/index.js list mcps | grep -c .
github workflow run ci.yml --ref main

# Phase 3
node cli/src/index.js hooks trigger production-tracking '{"event":"batch.complete","data":{}}'
node cli/src/index.js commands run production start-line --line=LINE01

# Phase 4
node ToolDiscovery/tool_discovery.js --run --source=pypi --category=industrial
node ToolDiscovery/tool_discovery.js --review

# Phase 5
npm run test:all
curl http://localhost:3000/api/health
```

---

## Key Metrics

| Metric | Current | Target |
|--------|---------|--------|
| Component implementations | 29/33 (87%) | 33/33 (100%) |
| Agent implementations | 3/7 (42%) | 7/7 (100%) |
| Skills with real logic | 0/6 (0%) | 6/6 (100%) |
| Commands with real ops | 0/24 (0%) | 24/24 (100%) |
| Hooks with actions | 0/3 (0%) | 3/3 (100%) |
| MCP tool docs matching impl | 3/7 (42%) | 7/7 (100%) |
| Python deps installed | 0% | 100% |
| Context modes | 1/3 (mock) | 3/3 |
| CI/CD passes | Partial | Full |
| Integration tests | 0 | ≥20 |