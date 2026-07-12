# ForgePilot v1.0.0

> AI-Powered Industrial Process Automation Framework

## Installation

```bash
# Option 1: One-line install (recommended)
npx -y forgepilot

# Option 2: npm global
npm install -g forgepilot

# Option 3: Docker
docker build -t forgepilot . && docker run -p 3000:3000 forgepilot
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

## Release Artifacts

| File | Size | Description |
|------|------|-------------|
| `forgepilot-v1.0.0-linux-x64.tar.gz` | 111K | Linux portable (extract & run) |
| `forgepilot-v1.0.0-linux-x64.sh` | 113K | Linux self-extracting installer |
| `forgepilot-v1.0.0-win-x64.zip` | 183K | Windows portable (extract & run) |
| `forgepilot.nsi` | 4.5K | Windows NSIS installer script |
| `install-windows.bat` | 987B | Windows fallback installer |

## Integrity Verification

```
SHA256 (forgepilot-v1.0.0-linux-x64.tar.gz) = 316bba08be07abca659fc933b7752878512f862a39774162b4b9d48660ae0c0b
SHA256 (forgepilot-v1.0.0-linux-x64.sh)     = e5c959e02040d62e14f5d4584c6617f2c1e0684f66e61af4062491bb92895a08
SHA256 (forgepilot-v1.0.0-win-x64.zip)      = 4d713d9b788a34385f73595856f49b37a66c03d8be886275a2d0b1840733ed94
```

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for full details.
