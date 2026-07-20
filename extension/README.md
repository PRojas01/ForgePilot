# ForgePilot — VS Code Extension

A sidebar panel for discovering, listing and running ForgePilot industrial automation components directly inside VS Code, Cursor or Windsurf.

## Features

- **Sidebar panel** in the Activity Bar with a dashboard view
- **Browse categories**: Agents, Skills, MCPs, Commands, Hooks, Loops, Settings
- **Run agents** with one click from the panel or command palette
- **Web API status** check (connects to `127.0.0.1` only — no external network)
- **CLI commands** registered in the command palette for quick access
- Compatible with **VS Code**, **Cursor** and **Windsurf** (all VS Code forks)

## Prerequisites

- [Node.js](https://nodejs.org/) >= 18
- ForgePilot project root (clone from https://github.com/PRojas01/ForgePilot)
- Python 3 (for internal MCP servers)

## Install from source (recommended)

### 1. Package the extension

```bash
cd extension/
npm install -g @vscode/vsce
vsce package
```

This produces `forgepilot-1.2.0.vsix` in the `extension/` directory.

### 2. Install in your editor

```bash
# VS Code
code --install-extension forgepilot-1.2.0.vsix

# Cursor
cursor --install-extension forgepilot-1.2.0.vsix

# Windsurf
windsurf --install-extension forgepilot-1.2.0.vsix
```

### 3. Open a ForgePilot project

Open the ForgePilot root folder as a workspace. The sidebar icon (zap) appears automatically.

If auto-detection fails, set `forgepilot.projectPath` in your settings:

```json
{
  "forgepilot.projectPath": "/absolute/path/to/ForgePilot"
}
```

## Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| `forgepilot.projectPath` | `""` | Absolute path to ForgePilot root. Auto-detected from workspace if empty. |
| `forgepilot.runToken` | `""` | Bearer token for protected API endpoints. |
| `forgepilot.apiPort` | `3200` | Port for the local ForgePilot web API. |

## Commands

Open the command palette (`Ctrl+Shift+P` / `Cmd+Shift+P`):

| Command | Description |
|---------|-------------|
| `ForgePilot: Refresh Components` | Reload the sidebar panel |
| `ForgePilot: List Agents` | Quick-pick list of available agents |
| `ForgePilot: List Skills` | Quick-pick list of available skills |
| `ForgePilot: List MCP Servers` | Quick-pick list of MCP servers |
| `ForgePilot: List Commands` | Quick-pick list of slash commands |
| `ForgePilot: List Hooks` | Quick-pick list of automation hooks |
| `ForgePilot: List Loops` | Quick-pick list of continuous improvement loops |
| `ForgePilot: Initialize Project` | Run `forgepilot init` in the workspace |
| `ForgePilot: Discover External Components` | Run `forgepilot discover` |
| `ForgePilot: Run Agent` | Select and run an agent |

## Security

- The web API connector binds exclusively to **127.0.0.1** (localhost).
- Bearer tokens are sent only to the local API server, never to external hosts.
- No telemetry or analytics are collected by this extension.

## Build the VSIX

```bash
npx @vscode/vsce package
```

Or with a pinned version:

```bash
npm install -g @vscode/vsce@2.24.0
vsce package
```

## License

MIT
