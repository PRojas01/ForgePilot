# ForgePilot

**AI-Powered Industrial Process Automation Framework**

ForgePilot is a comprehensive CLI toolkit and component marketplace for AI-assisted industrial process automation. Built on the Model Context Protocol (MCP), it provides pre-built agents, skills, commands, hooks, and integrations for manufacturing, process control, and industrial IoT environments.

---

## Architecture

```
ForgePilot/
├── cli/                    # CLI tool (Node.js)
│   ├── bin/               # Binary entry point
│   └── src/               # Source code
├── components/            # Reusable AI components
│   ├── agents/           # Multi-agent teams for industrial tasks
│   ├── skills/           # Specialized domain capabilities
│   ├── commands/         # Slash commands for production workflows
│   ├── mcps/            # MCP server integrations (OPC UA, Modbus, MQTT, S7)
│   ├── hooks/           # Automation triggers (alarms, production events)
│   ├── settings/        # Plant and protocol configuration
│   └── loops/           # Autonomous continuous improvement workflows
├── templates/            # Project templates (Python, JS, Rust)
└── docs/                # Documentation and guides
```

## Quick Start

```bash
# Install the CLI
npm install -g forgepilot

# Initialize in an industrial project
forgepilot init my-plant

# List available components
forgepilot list agents
forgepilot list mcps
forgepilot list loops

# Install an OPC UA MCP server
forgepilot install mcps opcua

# Run an AI agent
forgepilot agents run industrial-automation

# Start a quality monitoring loop
forgepilot start quality-monitoring
```

## Components Overview

| Category | Count | Description |
|----------|-------|-------------|
| Agents | 7 | Multi-agent teams: Automation, Quality, Maintenance, Supply Chain, Energy, Process Optimization, Safety |
| Skills | 6 | Domain capabilities: PLC, SCADA, IIoT, Robotics, Lean, Industry 4.0 |
| Commands | 4 | Slash command groups: Production, Maintenance, Quality, Safety |
| MCPs | 7 | Protocol integrations: OPC UA, Modbus, MQTT, S7, Industrial DB, Forge, PLC Toolkit |
| Hooks | 3 | Event triggers: Production tracking, Alarms, Reporting |
| Settings | 3 | Plant configuration, Protocols, Permissions |
| Loops | 4 | Autonomous workflows: Continuous Improvement, Quality, Maintenance, Tool Discovery |
| Actions | 3 | Outbound integrations: Email, MES push, Multi-channel notifications |

## Industrial Protocols Supported

- **OPC UA** (IEC 62541) — Unified Architecture for platform-independent communication
- **Modbus TCP/RTU** — Legacy industrial serial and TCP communication
- **MQTT** (OASIS) — Lightweight IoT messaging for sensor networks
- **S7 Protocol** — Siemens S7 PLC communication
- **Industrial Databases** — InfluxDB for time-series process data

## Web Catalog

Browse, search, and install components at the built-in web marketplace:

```bash
cd web && npm install && node server.js
# → http://localhost:3000
```

The web catalog provides:
- **Landing page** with hero, features, and one-click install
- **Component catalog** with search, filter by category, and detailed views
- **Install commands** ready to copy for every component
- **Comparison page** vs competing industrial AI projects
- **Onboarding overlay** for first-time users with provider selection
- **Web install wizard** — no terminal required
- **Direct AI deploy** — send prompts to OpenAI, Anthropic, DeepSeek, Groq, or Ollama from the dock
- **Chrome extension** — inject prompts directly into ChatGPT and Claude web interfaces

Deploy with Docker:
```bash
docker compose up -d
```

## Chrome Extension

Inject ForgePilot prompts directly into ChatGPT and Claude:

1. Open `chrome://extensions/` in Chrome
2. Enable Developer Mode
3. Click "Load unpacked" → select `web/extension/`
4. Configure your ForgePilot server URL
5. Navigate to ChatGPT or Claude
6. Click the ForgePilot icon → search → inject

See `web/extension-guide.md` for detailed instructions.

## Library (Python Protocol Adapters)

Real protocol implementations extracted from open-source industrial MCP projects:

| Adapter | Protocol | Source |
|---------|----------|--------|
| ModbusAdapter | Modbus TCP/RTU | xiao98/industrial-mcp |
| OPCUAAdapter | OPC UA | xiao98/industrial-mcp |
| MQTTAdapter | MQTT | xiao98/industrial-mcp |
| S7Adapter | Siemens S7 | adapted from industrial-mcp pattern |
| IndustrialDatabaseAdapter | InfluxDB | adapted from industrial-mcp pattern |

```bash
cd library && pip install -r requirements.txt
python -m library.cli serve --demo
```

## Continuous Tool Discovery

ForgePilot enriches its own catalog continuously. The `tool-discovery` loop
scans four sources — npm, GitHub, a curated PyPI watchlist, and an industrial
standards registry (IEC/ISA/ISO/OPC) — for new tools and MCP servers, scores
them by domain relevance, popularity, recency, and license, and queues them
for human review — nothing is ever auto-installed.

```bash
forgepilot discover                  # one-shot scan
forgepilot discover review           # list pending candidates
forgepilot discover approve <id>     # scaffold as draft component
forgepilot start tool-discovery --watch   # continuous mode (24h interval)
```

Candidates, provenance, and review state live under `.forgepilot/discovery/`.

## License

MIT
