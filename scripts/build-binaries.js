#!/usr/bin/env node
/* ForgePilot Build Script — Compile standalone binaries using pkg */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

// Parse arguments
const args = process.argv.slice(2);
const allPlatforms = args.includes('--all');
const platformArg = args.find(a => a.startsWith('--platform='))?.split('=')[1] ||
                    (args.includes('--platform') ? args[args.indexOf('--platform') + 1] : null);

// Platform targets
const TARGETS = {
  linux: [
    { target: 'node18-linux-x64', ext: '', name: 'forgepilot-linux-x64' },
    { target: 'node18-linux-arm64', ext: '', name: 'forgepilot-linux-arm64' },
  ],
  mac: [
    { target: 'node18-macos-x64', ext: '', name: 'forgepilot-macos-x64' },
    { target: 'node18-macos-arm64', ext: '', name: 'forgepilot-macos-arm64' },
  ],
  win: [
    { target: 'node18-win-x64', ext: '.exe', name: 'forgepilot-win-x64.exe' },
  ],
};

function log(msg) { console.log(`\x1b[36m[Build]\x1b[0m ${msg}`); }
function err(msg) { console.error(`\x1b[31m[Error]\x1b[0m ${msg}`); process.exit(1); }

// Check if pkg is installed
function checkPkg() {
  try {
    execSync('npx pkg --version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

// Install pkg if needed
function installPkg() {
  log('Installing pkg...');
  try {
    execSync('npm install --save-dev pkg', { cwd: ROOT, stdio: 'inherit' });
    log('pkg installed successfully');
  } catch (e) {
    err(`Failed to install pkg: ${e.message}`);
  }
}

// Create entry point for pkg
function createEntryPoint() {
  const entryContent = `#!/usr/bin/env node
// ForgePilot standalone binary entry point
// This file is used by pkg to compile the CLI

const path = require('path');
const fs = require('fs');

// When running as pkg binary, set base dir for components
if (process.pkg) {
  // pkg extracts assets to /snapshot/ForgePilot/
  process.env.FORGEPILOT_PKG_BASE = '/snapshot/ForgePilot';
}

// Run the CLI
require('./cli/src/index.js');
`;

  const entryPath = path.join(ROOT, 'forgepilot-pkg-entry.js');
  fs.writeFileSync(entryPath, entryContent);
  log('Created pkg entry point');
  return entryPath;
}

// Build for a specific target
async function buildTarget(entryPath, target, outputPath) {
  log(`Building ${target.name}...`);
  
  const cmd = `npx pkg "${entryPath}" --target ${target.target} --output "${path.join(outputPath, target.name)}" --compress gzip`;
  
  try {
    execSync(cmd, { cwd: ROOT, stdio: 'inherit' });
    log(`✅ ${target.name} built successfully`);
    return true;
  } catch (e) {
    console.error(`❌ Failed to build ${target.name}: ${e.message}`);
    return false;
  }
}

// Create README for distribution
function createDistReadme() {
  const readme = `# ForgePilot Binaries

Standalone executables — no Node.js required.

## Installation

### Linux/macOS
\`\`\`bash
chmod +x forgepilot-linux-x64
sudo mv forgepilot-linux-x64 /usr/local/bin/forgepilot
\`\`\`

### Windows
Extract \`forgepilot-win-x64.exe\` and add to PATH.

## Usage
\`\`\`bash
forgepilot init my-project
forgepilot list agents
forgepilot agents run industrial-automation
\`\`\`

## Web Interface
\`\`\`bash
forgepilot web
# → http://localhost:3000
\`\`\`

## Chrome Extension
See \`web/extension-guide.md\` for browser extension setup.

---
ForgePilot v${require('../package.json').version} — MIT License
`;

  fs.writeFileSync(path.join(DIST, 'README.md'), readme);
}

// Create portable archive scripts
function createPortableScripts() {
  // Linux/macOS portable script
  const unixScript = `#!/bin/bash
# ForgePilot Portable Launcher
DIR="$(cd "$(dirname "$0")" && pwd)"
exec "$DIR/forgepilot-linux-x64" "$@"
`;
  fs.writeFileSync(path.join(DIST, 'forgepilot'), unixScript);
  fs.chmodSync(path.join(DIST, 'forgepilot'), 0o755);

  // Windows batch file
  const winScript = `@echo off
REM ForgePilot Portable Launcher
"%~dp0forgepilot-win-x64.exe" %*
`;
  fs.writeFileSync(path.join(DIST, 'forgepilot.bat'), winScript);
}

// Create installer script
function createInstaller() {
  const installer = `#!/bin/bash
# ForgePilot Installer — installs binary to /usr/local/bin
set -e

INSTALL_DIR="/usr/local/bin"
VERSION="${require('../package.json').version}"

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
`;

  fs.writeFileSync(path.join(DIST, 'install.sh'), installer);
  fs.chmodSync(path.join(DIST, 'install.sh'), 0o755);
}

// Main
async function main() {
  console.log('\n🔧 ForgePilot Build System\n');

  // Check/install pkg
  if (!checkPkg()) {
    installPkg();
  }

  // Create entry point
  const entryPath = createEntryPoint();

  // Determine platforms to build
  let platforms = [];
  if (allPlatforms) {
    platforms = ['linux', 'mac', 'win'];
  } else if (platformArg && TARGETS[platformArg]) {
    platforms = [platformArg];
  } else {
    // Default: build for current platform
    const os = process.platform;
    if (os === 'linux') platforms = ['linux'];
    else if (os === 'darwin') platforms = ['mac'];
    else if (os === 'win32') platforms = ['win'];
    else platforms = ['linux', 'mac', 'win'];
  }

  log(`Building for: ${platforms.join(', ')}`);

  // Ensure dist directory
  if (!fs.existsSync(DIST)) fs.mkdirSync(DIST, { recursive: true });

  // Build each platform
  let successCount = 0;
  let failCount = 0;

  for (const platform of platforms) {
    const targets = TARGETS[platform];
    for (const target of targets) {
      const ok = await buildTarget(entryPath, target, DIST);
      if (ok) successCount++;
      else failCount++;
    }
  }

  // Create supporting files
  createDistReadme();
  createPortableScripts();
  createInstaller();

  // Cleanup
  fs.unlinkSync(entryPath);

  // Summary
  console.log('\n' + '='.repeat(50));
  console.log(`✅ Built: ${successCount} binaries`);
  if (failCount > 0) console.log(`❌ Failed: ${failCount}`);
  console.log(`📁 Output: ${DIST}`);
  console.log('='.repeat(50));

  // List files
  const files = fs.readdirSync(DIST);
  console.log('\nFiles:');
  files.forEach(f => {
    const stats = fs.statSync(path.join(DIST, f));
    const size = (stats.size / 1024 / 1024).toFixed(1);
    console.log(`  ${f} (${size} MB)`);
  });

  console.log('\n💡 Next steps:');
  console.log('  1. Test the binary: ./dist/forgepilot-linux-x64 --help');
  console.log('  2. Create release archive: tar -czf forgepilot-v1.2.0-linux.tar.gz -C dist .');
  console.log('  3. Upload to GitHub Releases');
}

main().catch(e => {
  console.error('Build failed:', e);
  process.exit(1);
});
