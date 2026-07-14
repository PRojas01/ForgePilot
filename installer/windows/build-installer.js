#!/usr/bin/env node
/* ForgePilot Windows Installer Builder */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const DIST = path.join(ROOT, 'dist');
const INSTALLER_DIR = path.join(ROOT, 'installer', 'windows');
const NSIS_SCRIPT = path.join(INSTALLER_DIR, 'forgepilot.nsi');

function log(msg) { console.log(`\x1b[36m[Windows Installer]\x1b[0m ${msg}`); }
function err(msg) { console.error(`\x1b[31m[Error]\x1b[0m ${msg}`); process.exit(1); }

// Check if makensis is available (NSIS compiler)
function checkNSIS() {
  try {
    execSync('makensis /VERSION', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

// Prepare files for installer
function prepareInstallerFiles() {
  log('Preparing installer files...');
  
  // Create temp directory for installer build
  const buildDir = path.join(INSTALLER_DIR, 'build');
  if (fs.existsSync(buildDir)) {
    fs.rmSync(buildDir, { recursive: true });
  }
  fs.mkdirSync(buildDir, { recursive: true });
  
  // Copy binary
  const binarySrc = path.join(DIST, 'forgepilot-win-x64.exe');
  const binaryDst = path.join(buildDir, 'forgepilot.exe');
  
  if (!fs.existsSync(binarySrc)) {
    err('Windows binary not found. Run "npm run build:win" first.');
  }
  
  fs.copyFileSync(binarySrc, binaryDst);
  log(`Copied binary: ${(fs.statSync(binaryDst).size / 1024 / 1024).toFixed(1)} MB`);
  
  // Copy LICENSE
  const licenseSrc = path.join(ROOT, 'LICENSE');
  if (fs.existsSync(licenseSrc)) {
    fs.copyFileSync(licenseSrc, path.join(buildDir, 'LICENSE'));
  } else {
    // Create a placeholder LICENSE
    fs.writeFileSync(path.join(buildDir, 'LICENSE'), 'MIT License\n\nForgePilot v1.2.0');
  }
  
  // Copy README
  const readmeSrc = path.join(ROOT, 'README.md');
  if (fs.existsSync(readmeSrc)) {
    fs.copyFileSync(readmeSrc, path.join(buildDir, 'README.md'));
  }
  
  log(`Files prepared in: ${buildDir}`);
  return buildDir;
}

// Build installer with NSIS
function buildInstaller(buildDir) {
  log('Building Windows installer...');
  
  // Update NSIS script to use build directory
  let nsisContent = fs.readFileSync(NSIS_SCRIPT, 'utf-8');
  
  // Create a modified NSIS script for this build
  const buildNsis = path.join(buildDir, 'forgepilot-build.nsi');
  
  // Replace file references to point to build directory
  let modifiedNsis = nsisContent
    .replace(/SetOutPath "\$INSTDIR"/g, `SetOutPath "$INSTDIR"`)
    .replace(/File "forgepilot\.exe"/g, `File "${buildDir}\\forgepilot.exe"`)
    .replace(/File "LICENSE"/g, `File "${buildDir}\\LICENSE"`)
    .replace(/File "README\.md"/g, `File "${buildDir}\\README.md"`);
  
  // Add output path
  modifiedNsis = modifiedNsis.replace(
    'OutFile "ForgePilot-Setup.exe"',
    `OutFile "${path.join(DIST, 'ForgePilot-Setup.exe')}"`
  );
  
  fs.writeFileSync(buildNsis, modifiedNsis);
  
  try {
    execSync(`makensis "${buildNsis}"`, { 
      stdio: 'inherit',
      timeout: 120000
    });
    log('✅ Windows installer built successfully');
    return true;
  } catch (e) {
    console.error('❌ Failed to build installer:', e.message);
    log('Note: NSIS must be installed on Windows to build the installer.');
    log('Download NSIS from: https://nsis.sourceforge.io/');
    return false;
  }
}

// Create alternative: simple ZIP package
function createZipPackage() {
  log('Creating ZIP package...');
  
  const buildDir = path.join(INSTALLER_DIR, 'build');
  const zipFile = path.join(DIST, 'ForgePilot-Windows.zip');
  
  // Create a batch file for easy installation
  const installBat = `@echo off
echo ================================
echo ForgePilot v1.2.0 Installer
echo ================================
echo.

REM Check if running as administrator
net session >nul 2>&1
if %errorLevel% == 0 (
    echo Running as administrator...
) else (
    echo Please run as administrator for PATH setup.
    echo Right-click this file and select "Run as administrator"
    pause
    exit /b 1
)

REM Create installation directory
if not exist "C:\\ForgePilot" mkdir "C:\\ForgePilot"

REM Copy files
copy /Y "forgepilot.exe" "C:\\ForgePilot\\"
copy /Y "README.md" "C:\\ForgePilot\\"

REM Add to PATH
setx PATH "%PATH%;C:\\ForgePilot"

echo.
echo ================================
echo Installation complete!
echo ================================
echo.
echo Open a new Command Prompt and run:
echo   forgepilot --help
echo.
pause
`;
  
  fs.writeFileSync(path.join(buildDir, 'install.bat'), installBat);
  
  // Create ZIP using PowerShell
  try {
    const zipCmd = `powershell -Command "Compress-Archive -Path '${buildDir}\\*' -DestinationPath '${zipFile}' -Force"`;
    execSync(zipCmd, { stdio: 'inherit' });
    log(`✅ ZIP package created: ${zipFile}`);
    return true;
  } catch (e) {
    log('ZIP creation failed, creating tar instead...');
    try {
      execSync(`tar -czf "${zipFile}" -C "${buildDir}" .`, { stdio: 'inherit' });
      log(`✅ TAR package created: ${zipFile}`);
      return true;
    } catch (e2) {
      log('Could not create archive. Files are in: ' + buildDir);
      return false;
    }
  }
}

// Main
async function main() {
  console.log('\n🔧 ForgePilot Windows Installer Builder\n');
  
  // Check if Windows binary exists
  const winBinary = path.join(DIST, 'forgepilot-win-x64.exe');
  if (!fs.existsSync(winBinary)) {
    err('Windows binary not found. Run "npm run build:win" first.');
  }
  
  // Prepare files
  const buildDir = prepareInstallerFiles();
  
  // Try NSIS installer
  let installerBuilt = false;
  if (checkNSIS()) {
    installerBuilt = buildInstaller(buildDir);
  } else {
    log('NSIS not found. Building ZIP package instead.');
    log('To build .exe installer, install NSIS: https://nsis.sourceforge.io/');
  }
  
  // Always create ZIP as fallback
  createZipPackage();
  
  // Summary
  console.log('\n' + '='.repeat(50));
  console.log('📦 Windows Distribution Files:');
  console.log('='.repeat(50));
  
  const files = fs.readdirSync(DIST);
  files.forEach(f => {
    if (f.includes('Windows') || f.includes('win')) {
      const stats = fs.statSync(path.join(DIST, f));
      const size = (stats.size / 1024 / 1024).toFixed(1);
      console.log(`  ${f} (${size} MB)`);
    }
  });
  
  console.log('\n💡 Options:');
  console.log('  1. ForgePilot-Setup.exe — Full installer with uninstaller');
  console.log('  2. ForgePilot-Windows.zip — Portable package with install.bat');
  console.log('  3. forgepilot-win-x64.exe — Standalone executable');
}

main().catch(e => {
  console.error('Build failed:', e);
  process.exit(1);
});
