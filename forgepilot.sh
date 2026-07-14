#!/bin/bash
# ForgePilot — Shell wrapper for CLI
# This script allows running ForgePilot without installing Node.js

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CLI_DIR="$SCRIPT_DIR/cli"

# Check if Node.js is available
if command -v node &> /dev/null; then
    NODE_CMD="node"
elif [ -f "/usr/local/bin/node" ]; then
    NODE_CMD="/usr/local/bin/node"
elif [ -f "$HOME/.nvm/versions/node/*/bin/node" ]; then
    NODE_CMD=$(ls -1 $HOME/.nvm/versions/node/*/bin/node 2>/dev/null | tail -1)
else
    echo "Error: Node.js is required but not found."
    echo "Install Node.js: https://nodejs.org/"
    exit 1
fi

# Run the CLI
exec "$NODE_CMD" "$CLI_DIR/src/index.js" "$@"
