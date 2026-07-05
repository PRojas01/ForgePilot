# Changelog

All notable changes to ForgePilot will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/),
and this project adheres to [Semantic Versioning](https://semver.org/).

---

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
