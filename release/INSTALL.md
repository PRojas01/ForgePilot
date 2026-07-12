# ForgePilot Installation Guide

## System Requirements
- Node.js >= 18.0.0 (for CLI)
- Python >= 3.10 (for protocol adapters — optional if only using CLI)
- npm (comes with Node.js)

## Quick Install

### 1. npm Global (recommended)
```bash
npm install -g forgepilot
forgepilot --version
```

### 2. One-liner (no install)
```bash
npx -y forgepilot init my-plant
```

### 3. Docker
```bash
docker build -t forgepilot . && docker run -p 3000:3000 forgepilot
# Open http://localhost:3000
```

### 4. From Source
```bash
git clone https://github.com/PRojas01/ForgePilot.git
cd forgepilot
npm install
node cli/bin/forgepilot --version
```

## Post-Install

```bash
# Initialize your plant
forgepilot init my-factory

# Browse available components
forgepilot list mcps

# Install OPC UA connectivity
forgepilot install mcps opcua

# Run an autonomous monitoring loop
forgepilot start continuous-improvement

# Open the web catalog
cd web && npm install && node server.js
```

## Troubleshooting

### "command not found: forgepilot"
Ensure npm global bin is in your PATH:
```bash
export PATH=$PATH:$(npm bin -g)
```

### Python not found
Install Python 3.10+ from python.org. MCP servers require Python.

### Port 3000 in use
```bash
PORT=3001 node web/server.js
```

## Uninstall

```bash
npm uninstall -g forgepilot
rm -rf .forgepilot  # Remove plant configuration
```
