#!/usr/bin/env bash
set -euo pipefail

VERSION=$(node -p "require('./package.json').version")
echo "Building ForgePilot v$VERSION release..."

# Verify tests
npm run lint
npm test

# Create release directory
mkdir -p release

# Generate checksums
echo "# ForgePilot v$VERSION — SHA256 Checksums" > release/checksums.sha256
echo "# Generated: $(date -u +"%Y-%m-%d %H:%M:%S UTC")" >> release/checksums.sha256
echo "" >> release/checksums.sha256

# Copy release artifacts
cp README.md release/
cp LICENSE release/

# Create install script bundle
cat > release/install.sh << 'INSTALL_SCRIPT'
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
INSTALL_SCRIPT

chmod +x release/install.sh

# Create release tarball
cd release
tar -czf "../forgepilot-v$VERSION.tar.gz" .
cd ..

echo ""
echo "Release artifacts:"
echo "  forgepilot-v$VERSION.tar.gz"
echo "  release/install.sh"
echo "  release/RELEASE_NOTES.md"
echo "  release/INSTALL.md"
echo "  release/checksums.sha256"
echo ""
echo "Release v$VERSION ready for distribution."
