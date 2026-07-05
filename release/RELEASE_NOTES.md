# ForgePilot v1.0.0

> AI-Powered Industrial Process Automation Framework

## Installation

```bash
# Option 1: One-line install (recommended)
npx -y forgepilot

# Option 2: npm global
npm install -g forgepilot

# Option 3: Docker
docker run -p 3000:3000 forgepilot/forgepilot
```

## What's New

ForgePilot v1.0.0 is the first stable release, providing:

### CLI (7 commands)
- `forgepilot init [name]` — Initialize project
- `forgepilot list <category>` — List available components
- `forgepilot install <category> <name>` — Install components
- `forgepilot uninstall <category> <name>` — Remove components
- `forgepilot start <loop-name>` — Start autonomous loops
- `forgepilot apply <settings-name>` — Apply configurations
- `forgepilot agents run <name>` — Run AI agents
- `forgepilot skills run <name> <tool>` — Execute skills
- `forgepilot --version` — Show version

### Protocol Adapters
- OPC UA (asyncua)
- Modbus TCP (pymodbus)
- MQTT (paho-mqtt)
- Siemens S7 (python-snap7)
- InfluxDB (influxdb-client)

### Components (33+)
- 7 AI Agents (3 executable, 4 blueprints)
- 6 Skills (6 executable)
- 4 Command groups
- 7 MCP Servers (all real implementations)
- 3 Event Hooks
- 3 Settings profiles
- 3 Autonomous Loops

### Web Catalog
- Component marketplace with search/filter
- Detail pages with installation instructions
- Competition comparison (8 alternatives)
- Responsive SPA design

### Developer Experience
- 89 tests (63 core + 26 web API)
- DevControl governance (18 security controls)
- Context Runtime with mock data
- 5 code templates (Python, Java, Rust, JS)
- Docker support
- MIT licensed

## Integrity Verification

```
SHA256 (forgepilot-linux-x64) = ...
SHA256 (forgepilot-linux-arm64) = ...
SHA256 (forgepilot-win-x64.exe) = ...
```

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for full details.
