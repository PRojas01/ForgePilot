# Changelog

All notable changes to ForgePilot will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/),
and this project adheres to [Semantic Versioning](https://semver.org/).

---

## [1.2.0] — 2026-07-14

### Added
- **Onboarding System**: 3-step welcome overlay for first-time users with provider selection and dock tour.
- **Web Install Wizard**: Browser-based setup wizard that detects Node.js, npm, and ForgePilot prerequisites — no terminal required.
- **API Key Management**: Secure localStorage-based API key storage with provider testing (OpenAI, Anthropic, DeepSeek, Groq, Ollama).
- **Direct AI Provider Integration**: One-click send prompts to AI providers from the dock. Supports OpenAI, Anthropic, DeepSeek, Groq, Ollama, and custom OpenAI-compatible endpoints.
- **Chrome Extension**: Manifest V3 extension for injecting prompts directly into ChatGPT and Claude web interfaces.
  - `extension/manifest.json` with ChatGPT/Claude permissions
  - `popup.html/css/js` with glassmorphism dark theme UI
  - `content-chatgpt.js`: React-compatible textarea injection
  - `content-claude.js`: ProseMirror clipboard-based injection
  - `background.js`: Service worker for cross-script messaging
- **Server CORS for Extensions**: `chrome-extension://` origins now supported with proper CORS headers.
- **Server API Endpoints**: `/api/extension/prompts`, `/api/extension/config`, `/api/extension/inject` for Chrome extension.
- **Install Check API**: `GET /api/install/check` detects Node.js, npm, and ForgePilot installation status.

### Changed
- Dock deploy button now opens AI Deploy modal ("Send to AI") instead of console copy.
- Navigation: removed duplicate `/prompts` route, unified to dock.

### Security
- XSS fixes in inline onclick handlers (migrated to event delegation).
- API keys stored with basic obfuscation in localStorage (not plaintext).
- Rate limiting on extension injection endpoint.

---

## [1.1.1] — 2026-07-12

### Fixed
- CLI: `--key=value` arguments reached agents/skills/commands/actions with the
  `--` prefix intact, so every parameterized `commands run` failed with
  "Missing required argument". Shared `parseKV` parser now strips it.
- CI: the web job hung indefinitely (`require(server.js)` starts a listener);
  it now syntax-checks the bundle and runs the real 38-check web API suite.
- Repository metadata and docs pointed to a placeholder GitHub org and
  unregistered domains (forgepilot.dev / forgepilot.ai); all references now
  point to the real repository.

### Security
- `express.json` body size capped at 100kb.
- CSP no longer allows `unsafe-inline` scripts; the SPA's inline handlers were
  migrated to delegated listeners.
- `/api/run/*`, `/api/apply/*` and mutating `/api/discover/*` endpoints are
  disabled when `NODE_ENV=production` unless `FORGEPILOT_ENABLE_RUN=1`, with
  optional `FORGEPILOT_RUN_TOKEN` bearer auth — actions can perform outbound
  HTTP with caller-supplied URLs (SSRF surface on public deployments).

### Added
- `GET /api/health` endpoint (status, version, uptime, run-API state).

---

## [1.1.0] — 2026-07-05

### Added
- **Continuous Tool Discovery**: `forgepilot discover` scans npm and GitHub for
  new industrial tools/MCP servers, scores them (relevance, popularity, recency,
  license), and queues them for human review; `discover review|approve|reject`
  manage the pipeline. New `tool-discovery` autonomous loop (24h interval).
  Optional `GITHUB_TOKEN` raises GitHub search rate limits. Approvals record
  provenance and license-review status in `component.json`.
- **Web ↔ CLI parity**: the web catalog can now run agents, skill tools,
  commands, single loop cycles, and apply settings via `/api/run/*` and
  `/api/apply/*`; new `/discovery` page drives the discovery pipeline from the
  browser. Execution endpoints share the CLI engine in-process with stricter
  rate limiting; component names are validated against path traversal.
- **Python packaging**: `library/pyproject.toml` with per-protocol optional
  extras (`[all]`, `[modbus]`, `[opcua]`, `[mqtt]`, `[s7]`, `[influxdb]`, `[dev]`).
- **Tests**: 67 core + 33 web + 28 discovery + 43 context + 33 hooks/loops in
  Node, 32 Python adapter tests — all green. New CI job runs Python 3.10/3.12.

### Fixed
- `library/server.py` crashed with `TypeError` on every tool/device/resource
  registration (structlog-style kwargs passed to stdlib logging).
- `S7Adapter` failed to import with python-snap7 ≥ 2.0 (`snap7.types` renamed
  to `snap7.type`); `read`/`write` now guard when disconnected and no longer
  raise `ValueError` on symbolic addresses.
- `OPCUAAdapter` malformed the endpoint when given a full `opc.tcp://` URL as host.
- `IndustrialDatabaseAdapter.connect()` reported success without pinging the server.
- `plc-programming` skill had three syntax errors (invalid regexes, missing
  object key) that prevented it from loading at all.
- Python test suite was unrunnable (missing pytest-asyncio, broken fixtures).

## [1.0.0] — 2026-07-05

### Added
- **CLI**: 10+ commands (init, list, install, uninstall, start, apply, agents run, skills run, commands run, version, help)
- **Protocol Adapters**: 5 Python adapters for Modbus, OPC UA, MQTT, S7, InfluxDB — all with lazy imports
- **MCP Servers**: 7 servers (opcua, modbus, mqtt, s7, industrial-database, forge-mcp, plc-toolkit)
- **Web Catalog**: Express + SPA with landing, catalog, detail, comparison pages
- **33 Components**: 7 agents, 6 skills, 4 commands, 7 mcps, 3 hooks, 3 settings, 3 loops
- **Context Runtime**: Plant, metrics, alarms, MES contexts with mock data
- **DevControl Governance**: 18 security controls, 24 protected path patterns
- **Docker**: Dockerfile + docker-compose.yml for single-container deployment
- **Templates**: 5 code templates (Python, Java, Rust, JavaScript)
- **Installers**: bash auto-install + TUI installer for non-technical users
- **90 Tests**: 64 core tests + 26 web API tests

### Security
- CSP headers on web API
- Rate limiting (100 req/min per IP)
- Input sanitization on all CLI commands
- Path traversal prevention
- HTML sanitization in SPA
- No hardcoded secrets
- Lazy Python imports prevent crash-on-missing-deps

### Fixed
- RedTeam audit: 20 issues resolved (7 critical, 6 high, 4 medium, 3 low)
- CLI `--version` now functional
- Installer no longer hardcodes paths
- Docker build context corrected
- Competition table uses real data (not `Math.random()`)
- Web API caching (60s TTL)
- S7 adapter ThreadPoolExecutor (non-blocking)
- SPA search debounced (300ms)
- Loop logger references resolved
