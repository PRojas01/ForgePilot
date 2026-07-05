# ForgePilot - Industrial Process Automation

## Project Context
ForgePilot is a CLI framework and component marketplace for AI-powered industrial process automation. It provides agents, skills, commands, MCP integrations, hooks, settings, and loops tailored for manufacturing, process control, and industrial IoT.

**License:** MIT | **Stack:** Node.js 20+ / Python 3.10+ | **Status:** v1.0.0

## Key Directories
- `cli/` - CLI tool source (Node.js)
- `components/agents/` - Multi-agent teams for industrial tasks
- `components/skills/` - Domain-specific capabilities
- `components/commands/` - Slash command definitions
- `components/mcps/` - MCP server configurations for industrial protocols
- `components/hooks/` - Automation event triggers
- `components/settings/` - Plant and protocol settings
- `components/loops/` - Autonomous workflow loops
- `components/actions/` - Outbound integrations (email, MES, notifications)
- `library/` - Python protocol adapters (Modbus, OPC UA, MQTT, S7, InfluxDB)
- `web/` - Web catalog (Express + SPA)
- `templates/` - Code templates (Python, Java, Rust, JavaScript)
- `docs/` - Project documentation
- `scripts/` - Installer scripts

## Naming Conventions
- Agents: kebab-case (e.g., `industrial-automation`)
- Skills: kebab-case (e.g., `plc-programming`)
- Commands: prefixed by domain (e.g., `production/`, `maintenance/`)
- MCPs: protocol name (e.g., `opcua`, `modbus`)
- Hooks: event-based name (e.g., `production-tracking`)

## Architecture
The CLI uses a plugin-based architecture. Each component category is loaded dynamically from the `components/` directory. MCP servers run as subprocesses (Node.js spawns Python). Hooks are event-driven callbacks triggered by the CLI lifecycle.

## DevControl
This project is governed by DevControl v2.1.0. Read `docs/08-agent-rules.md` before making changes. Protected paths and blocked commands are defined in `.devcontrol/policy.json`.

## Commands
```bash
forgepilot init [name]              # Initialize project
forgepilot list <category>           # List available components
forgepilot install <cat> <name>      # Install a component
forgepilot uninstall <cat> <name>    # Remove installed component
forgepilot start <loop-name>         # Start a loop
forgepilot apply <settings-name>     # Apply settings profile
forgepilot discover                  # Scan external registries for new tools
forgepilot discover review           # List pending discovery candidates
forgepilot discover approve <id>     # Scaffold approved candidate as component
forgepilot --version                 # Show version
```

## Tests
```bash
npm test        # 49+ tests
npm run lint    # Validate component structure
```
