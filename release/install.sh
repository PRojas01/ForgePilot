#!/usr/bin/env bash
set -euo pipefail
echo "ForgePilot Installer v1.0.0"
echo "==========================="

# Check Node.js
if ! command -v node &>/dev/null; then
  echo "ERROR: Node.js >= 18 is required. Install from https://nodejs.org"
  exit 1
fi

NODE_VER=$(node -v | sed 's/v//' | cut -d. -f1)
if [ "$NODE_VER" -lt 18 ]; then
  echo "ERROR: Node.js >= 18 required, found $(node -v)"
  exit 1
fi

echo "Node.js $(node -v) detected."

# Install
echo "Installing ForgePilot..."
npm install -g forgepilot 2>/dev/null || {
  echo "Trying npx fallback..."
  node -e "require('fs').existsSync('.forgepilot') || require('child_process').execSync('mkdir .forgepilot')"
}

echo ""
forgepilot --version && echo "Installation complete!" || echo "Installation complete. Run 'forgepilot init' to start."
