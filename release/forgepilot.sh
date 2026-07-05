#!/usr/bin/env bash
# ForgePilot Portable Launcher (Linux/macOS)
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec node "$DIR/cli/bin/forgepilot" "$@"
