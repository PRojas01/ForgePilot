#!/bin/bash
# ForgePilot Installer — installs binary to /usr/local/bin
set -e

INSTALL_DIR="/usr/local/bin"
VERSION="1.2.0"

echo "🚀 ForgePilot v$VERSION Installer"
echo "================================"

# Detect platform
ARCH=$(uname -m)
OS=$(uname -s)

case "$OS" in
  Linux)
    case "$ARCH" in
      x86_64) BINARY="forgepilot-linux-x64" ;;
      aarch64|arm64) BINARY="forgepilot-linux-arm64" ;;
      *) echo "Unsupported architecture: $ARCH"; exit 1 ;;
    esac
    ;;
  Darwin)
    case "$ARCH" in
      x86_64) BINARY="forgepilot-macos-x64" ;;
      arm64) BINARY="forgepilot-macos-arm64" ;;
      *) echo "Unsupported architecture: $ARCH"; exit 1 ;;
    esac
    ;;
  *)
    echo "Unsupported OS: $OS"
    echo "For Windows, use forgepilot-win-x64.exe directly"
    exit 1
    ;;
esac

echo "Platform: $OS $ARCH"
echo "Binary: $BINARY"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SRC="$SCRIPT_DIR/$BINARY"

if [ ! -f "$SRC" ]; then
  echo "❌ Binary not found: $SRC"
  echo "Make sure you extracted all files from the archive."
  exit 1
fi

echo "Installing to $INSTALL_DIR/forgepilot..."
sudo cp "$SRC" "$INSTALL_DIR/forgepilot"
sudo chmod +x "$INSTALL_DIR/forgepilot"

echo ""
echo "✅ ForgePilot installed successfully!"
echo ""
echo "Run 'forgepilot --help' to get started."
echo "Run 'forgepilot init my-project' to initialize a project."
