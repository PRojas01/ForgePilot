# Architecture Summary — ForgePilot

## Stack
- CLI: Node.js 20+ (0 dependencies)
- Adapters: Python 3.10+ (FastAPI, pymodbus, asyncua, paho-mqtt, python-snap7, influxdb-client)
- Web: Express (npm)
- MCP: Node.js spawns Python subprocess

## Module Map
- `cli/src/index.js` — CLI entry (218 loc)
- `library/adapters/` — Protocol adapters (682 loc total)
- `library/server.py` — MCPServer framework (66 loc)
- `web/server.js` — Express API (56 loc)
- `web/api/registry.js` — Component scanning (57 loc)
- `web/public/js/app.js` — SPA frontend (435 loc)

## Fixed Ports
- Web API: 3000 (configurable via PORT env)
- MCP servers: dynamic port via CLI arg

## Key Patterns
- Lazy imports in Python adapters (no crash on missing deps)
- 60s cache in web registry
- ThreadPoolExecutor in S7 adapter (max 4 workers)
- Component filesystem registry (no DB)
