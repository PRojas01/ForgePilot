#!/usr/bin/env bash
set -euo pipefail

# ForgePilot One-Click Install
# Usage: curl -sSL https://forgepilot.dev/install.sh | bash

INSTALL_DIR="${INSTALL_DIR:-$HOME/forgepilot}"

echo "ForgePilot — One-click install"
echo ""

# Check deps
for cmd in node npm git; do
  if ! command -v "$cmd" &>/dev/null; then
    echo "Error: $cmd is required. Install Node.js from https://nodejs.org"
    exit 1
  fi
done

echo "Node $(node --version) | npm $(npm --version)"

# Try npm first
if npm install -g forgepilot 2>/dev/null; then
  echo "Installed via npm. Run 'forgepilot --version' to verify."
  exit 0
fi

# Fallback: GitHub clone
if [ -d "$INSTALL_DIR" ]; then
  echo "Updating existing installation at $INSTALL_DIR..."
  cd "$INSTALL_DIR" && git pull --ff-only 2>/dev/null || true
else
  echo "Cloning from GitHub..."
  git clone --depth 1 https://github.com/forgepilot/forgepilot.git "$INSTALL_DIR"
fi

cd "$INSTALL_DIR"
npm link 2>/dev/null && echo "CLI linked globally" || echo "CLI available at node $INSTALL_DIR/cli/src/index.js"
echo ""
echo "Done! Run 'forgepilot --version' to verify."
