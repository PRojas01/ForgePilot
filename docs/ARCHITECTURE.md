# ForgePilot Architecture

## Overview

ForgePilot is a CLI framework and component marketplace for AI-powered industrial process automation. It provides a modular architecture where components (agents, skills, MCP servers, hooks, loops) are discovered from the filesystem and can be installed, executed, and composed by the user.

## Layers

### 1. CLI Layer (Node.js, 0 dependencies)
The CLI (`cli/src/index.js`) is the main user interface. It provides 10+ commands:
- `init` — project initialization
- `list` — component discovery
- `install` / `uninstall` — component management
- `start` — loop execution
- `apply` — settings application
- `agents run` / `skills run` / `commands run` — component execution
- `version` / `help`

### 2. Context Runtime Layer (Node.js)
The Context Runtime (`cli/src/context/`) provides a unified data layer for agents, hooks, and loops:
- **PlantContext** — production lines, stations, OEE calculation
- **MetricsContext** — SPC samples, RUL estimates
- **AlarmContext** — alarm lifecycle management
- **MESContext** — production orders, batches, materials

Three modes: `mock` (synthetic data), `mcp` (real data via MCPs), `file` (JSON files).

### 3. Component Layer (Filesystem Registry)
Components are stored as directories under `components/`:
- `agents/` — executable agent.js modules
- `skills/` — executable skill.js modules
- `commands/` — command definitions in commands.json
- `mcps/` — MCP server implementations (server.js spawns server.py)
- `hooks/` — event-driven hook.js modules
- `settings/` — JSON configuration profiles
- `loops/` — autonomous loop.js modules

### 4. Protocol Adapter Layer (Python)
The Python library (`library/adapters/`) provides real protocol implementations:
- **ModbusAdapter** — pymodbus (async Modbus TCP client)
- **OPCUAAdapter** — asyncua (OPC UA client/server)
- **MQTTAdapter** — paho-mqtt (pub/sub messaging)
- **S7Adapter** — python-snap7 (Siemens S7 communication)
- **IndustrialDatabaseAdapter** — influxdb-client (time-series data)

All adapters use lazy imports and async connect/disconnect patterns.

### 5. MCP Server Layer (Node.js → Python Bridge)
MCP servers (7 total) provide AI agents with access to industrial protocols:
- `server.js` — Node.js launcher that spawns python3 server.py
- `server.py` — Python MCPServer or FastMCP with tool definitions
- Communication via stdio MCP protocol

### 6. Web Layer (Express + SPA)
The web catalog (`web/`) provides a browser-based component marketplace:
- Express REST API with 60s file system cache
- SPA frontend (vanilla JS) with landing, catalog, detail, comparison pages
- Docker deployment support

## Data Flow

```
User → CLI/Web
  → Component Registry (filesystem scan, 60s cache)
  → Install/Execute component
    → Agent/Skill: uses Context Runtime (mock/mcp/file)
    → MCP Server: spawns Python subprocess → protocol adapter → plant device
    → Loop: interval-based condition/action cycle with Context
    → Hook: event-triggered action with Context
```

## Key Design Decisions

- **Filesystem as database**: No relational DB. Components are files. Configuration is JSON. Portable, versionable, simple.
- **Python for adapters**: Best ecosystem for industrial protocols (pymodbus, asyncua, python-snap7).
- **0 npm dependencies in CLI**: The CLI uses only native Node.js modules. Zero install cost.
- **Lazy imports**: Python adapters import heavy protocol libraries only when instantiated.
- **Mock-first development**: Context Runtime provides realistic mock data for development and testing without real PLCs.
- **DevControl governance**: All development is governed by DevControl v2 (18 security controls, 24 protected path patterns, 4-phase gates).

## Security

- 100% on-premise — no data sent to external servers
- CSP headers + rate limiting on web API
- Input sanitization on all user-facing commands
- Path traversal prevention in CLI and web API
- Command policy engine blocks destructive operations
- No hardcoded secrets (all configurable via env vars)

## Ports

| Service | Port | Configurable |
|---------|------|-------------|
| Web API | 3000 | PORT env var |
| MCP Servers | dynamic | CLI argument |
