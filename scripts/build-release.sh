#!/usr/bin/env bash
set -euo pipefail

VERSION=$(node -p "require('./package.json').version")
echo "=== ForgePilot v$VERSION Multi-Platform Release Build ==="
echo ""

BUILD_DIR="build"
mkdir -p "$BUILD_DIR"

# ── Determine which files to include ──────────────────────────────────────────
# We ship: cli/, components/, library/, web/, templates/, docs/ (minimal),
#          + config files at root (.npmignore, package.json, etc.)
# We exclude: .git/, node_modules/, __pycache__/, *.pyc, tests/
SOURCE_FILES=()
while IFS= read -r f; do
  SOURCE_FILES+=("$f")
done < <(
  git ls-files --cached --others --exclude-standard 2>/dev/null \
    | grep -v '^\.git/' \
    | grep -v '^node_modules/' \
    | grep -v '^__pycache__/' \
    | grep -v '\.pyc$' \
    | grep -v '^tests/' \
    | grep -v '^\.pytest_cache/' \
    | grep -v '^release/' \
    | grep -v '^build/' \
    | grep -v '^forgepilot-v' \
    | grep -v '^\.github/' \
    | grep -v '^\.gitignore$' \
    | grep -v '^\.dockerignore$' \
    | grep -v '^\.npmignore$' \
    | grep -v '^\.devcontrol/' \
    | grep -v '^\.forgepilot/' \
    | grep -v '^CLAUDE\.md$' \
    | grep -v '^PROPUESTA\.md$' \
    | grep -v '^REDTEAM\.md$' \
    | grep -v '^SECURITY\.md$' \
    | grep -v '^CONTRIBUTING\.md$' \
    || true
)

# If git ls-files fails (no git), use find
if [ ${#SOURCE_FILES[@]} -eq 0 ]; then
  echo "Warning: git not available, using find fallback..."
  while IFS= read -r f; do
    SOURCE_FILES+=("${f#./}")
  done < <(
    find . -type f \
      -not -path './.git/*' \
      -not -path './node_modules/*' \
      -not -path './__pycache__/*' \
      -not -path './.pytest_cache/*' \
      -not -path './release/*' \
      -not -path './build/*' \
      -not -path './.devcontrol/*' \
      -not -path './.forgepilot/*' \
      -not -path './.github/*' \
      -not -name '*.pyc' \
      -not -name 'forgepilot-v*' \
      -not -name '.gitignore' \
      -not -name '.dockerignore' \
      -not -name '.npmignore' \
      -not -name 'CLAUDE.md' \
      -not -name 'PROPUESTA.md' \
      -not -name 'REDTEAM.md' \
      -not -name 'SECURITY.md' \
      -not -name 'CONTRIBUTING.md' \
      | sed 's|^\./||'
  )
fi

echo "Packaging ${#SOURCE_FILES[@]} source files..."

# ── Common launchers ──────────────────────────────────────────────────────────

cat > "$BUILD_DIR/forgepilot.sh" << 'LAUNCHER_SH'
#!/usr/bin/env bash
# ForgePilot Portable Launcher (Linux/macOS)
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec node "$DIR/cli/bin/forgepilot" "$@"
LAUNCHER_SH
chmod +x "$BUILD_DIR/forgepilot.sh"

cat > "$BUILD_DIR/forgepilot.bat" << 'LAUNCHER_BAT'
@echo off
REM ForgePilot Portable Launcher (Windows)
set "DIR=%~dp0"
node "%DIR%cli\bin\forgepilot" %*
LAUNCHER_BAT

# ── Build Linux Portable ──────────────────────────────────────────────────────
echo ""
echo "--- Linux Portable (tar.gz) ---"
PORTABLE_LINUX="forgepilot-v$VERSION-linux-x64.tar.gz"
mkdir -p "$BUILD_DIR/forgepilot-portable"
cp -r --parents "${SOURCE_FILES[@]}" "$BUILD_DIR/forgepilot-portable/" 2>/dev/null || {
  # --parents not available on all platforms; use tar instead
  tar -c "${SOURCE_FILES[@]}" | tar -x -C "$BUILD_DIR/forgepilot-portable/"
}
cp "$BUILD_DIR/forgepilot.sh" "$BUILD_DIR/forgepilot-portable/forgepilot.sh"
cp README.md "$BUILD_DIR/forgepilot-portable/"
cp LICENSE "$BUILD_DIR/forgepilot-portable/"
cd "$BUILD_DIR"
tar -czf "$PORTABLE_LINUX" forgepilot-portable/
cd ..
rm -rf "$BUILD_DIR/forgepilot-portable"
echo "  Created: $PORTABLE_LINUX ($(du -h "$BUILD_DIR/$PORTABLE_LINUX" | cut -f1))"

# ── Build Windows Portable ────────────────────────────────────────────────────
echo ""
echo "--- Windows Portable (zip) ---"
PORTABLE_WIN="forgepilot-v$VERSION-win-x64.zip"
mkdir -p "$BUILD_DIR/forgepilot-portable"
cp -r --parents "${SOURCE_FILES[@]}" "$BUILD_DIR/forgepilot-portable/" 2>/dev/null || {
  tar -c "${SOURCE_FILES[@]}" | tar -x -C "$BUILD_DIR/forgepilot-portable/"
}
cp "$BUILD_DIR/forgepilot.bat" "$BUILD_DIR/forgepilot-portable/forgepilot.bat"
cp README.md "$BUILD_DIR/forgepilot-portable/"
cp LICENSE "$BUILD_DIR/forgepilot-portable/"
cd "$BUILD_DIR"
zip -rq "$PORTABLE_WIN" forgepilot-portable/
cd ..
rm -rf "$BUILD_DIR/forgepilot-portable"
echo "  Created: $PORTABLE_WIN ($(du -h "$BUILD_DIR/$PORTABLE_WIN" | cut -f1))"

# ── Build Linux Installer (self-extracting) ───────────────────────────────────
echo ""
echo "--- Linux Installer (self-extracting .sh) ---"
INSTALLER_LINUX="forgepilot-v$VERSION-linux-x64.sh"

# Create the tarball payload (no directory prefix for the tarball)
mkdir -p "$BUILD_DIR/installer-content"
cp -r --parents "${SOURCE_FILES[@]}" "$BUILD_DIR/installer-content/" 2>/dev/null || {
  tar -c "${SOURCE_FILES[@]}" | tar -x -C "$BUILD_DIR/installer-content/"
}
cp "$BUILD_DIR/forgepilot.sh" "$BUILD_DIR/installer-content/forgepilot.sh"
cp README.md "$BUILD_DIR/installer-content/"
cp LICENSE "$BUILD_DIR/installer-content/"

# Build the self-extracting installer header
cat > "$BUILD_DIR/installer-header.sh" << 'INSTALLER_HEADER'
#!/usr/bin/env bash
# ForgePilot Self-Extracting Installer v1.0.0
set -euo pipefail

VERSION="1.0.0"
INSTALL_DIR="${INSTALL_DIR:-$HOME/forgepilot}"
BIN_DIR="${BIN_DIR:-/usr/local/bin}"

# Parse args: I_DIR=/path or INSTALL_DIR=/path or -d=/path
for arg in "$@"; do
  case "$arg" in
    --help|-h)
      echo "Usage: $0 [INSTALL_DIR=/path]"
      echo "  INSTALL_DIR  Installation directory (default: \$HOME/forgepilot)"
      echo "  BIN_DIR       Symlink directory (default: /usr/local/bin)"
      exit 0
      ;;
    *=*)
      key="${arg%%=*}"
      val="${arg#*=}"
      case "$key" in
        INSTALL_DIR|I_DIR|dir|d) INSTALL_DIR="$val" ;;
        BIN_DIR|bin) BIN_DIR="$val" ;;
      esac
      ;;
  esac
done

echo "ForgePilot v$VERSION Installer"
echo "============================="
echo ""

# Check Node.js
if ! command -v node &>/dev/null; then
  echo "ERROR: Node.js >= 18 is required."
  echo "  Install from: https://nodejs.org"
  echo "  Or use:       nvm install 18"
  exit 1
fi
NODE_VER=$(node -v | sed 's/v//' | cut -d. -f1)
if [ "$NODE_VER" -lt 18 ]; then
  echo "ERROR: Node.js >= 18 required, found $(node -v)"
  exit 1
fi
echo "  Node.js: $(node -v)"
echo ""

# Extract payload
echo "Extracting to $INSTALL_DIR ..."
mkdir -p "$INSTALL_DIR"
PAYLOAD_LINE=$(awk '/^__PAYLOAD_BELOW__$/ {print NR+1; exit 0}' "$0")
tail -n+"$PAYLOAD_LINE" "$0" | tar -xzf - -C "$INSTALL_DIR"
COUNT=$(find "$INSTALL_DIR" -maxdepth 2 -type f | wc -l)
echo "  Extracted $COUNT files"
echo ""

# Make launcher executable
[ -f "$INSTALL_DIR/forgepilot.sh" ] && chmod +x "$INSTALL_DIR/forgepilot.sh"

# Create symlink if possible
if [ -d "$BIN_DIR" ] && [ -w "$BIN_DIR" ]; then
  ln -sf "$INSTALL_DIR/forgepilot.sh" "$BIN_DIR/forgepilot"
  echo "  Symlink: $BIN_DIR/forgepilot -> $INSTALL_DIR/forgepilot.sh"
elif [ -d "$HOME/.local/bin" ]; then
  ln -sf "$INSTALL_DIR/forgepilot.sh" "$HOME/.local/bin/forgepilot"
  echo "  Symlink: $HOME/.local/bin/forgepilot -> $INSTALL_DIR/forgepilot.sh"
  echo "  Ensure ~/.local/bin is in your PATH"
else
  echo "  To use from anywhere, run:"
  echo "    export PATH=\"\$PATH:$INSTALL_DIR\""
  echo "    alias forgepilot='$INSTALL_DIR/forgepilot.sh'"
fi

echo ""
echo "ForgePilot v$VERSION installed!"
echo "  Run: forgepilot --version"
echo "  Run: forgepilot help"

exit 0
__PAYLOAD_BELOW__
INSTALLER_HEADER

# Fix version strings in header and NSIS (heredocs can't expand variables)
sed -i "s/VERSION=\"1.0.0\"/VERSION=\"$VERSION\"/" "$BUILD_DIR/installer-header.sh"
sed -i "s/!define PRODUCT_VERSION \"1.0.0\"/!define PRODUCT_VERSION \"$VERSION\"/" "$BUILD_DIR/forgepilot.nsi"
sed -i "s/ForgePilot v1\.0\.0 Installer/ForgePilot v$VERSION Installer/g" "$BUILD_DIR/install-windows.bat"
sed -i "s/ForgePilot v1\.0\.0 Windows Installer/ForgePilot v$VERSION Windows Installer/g" "$BUILD_DIR/install-windows.bat"

# Append payload (files stored without directory prefix)
cat "$BUILD_DIR/installer-header.sh" > "$BUILD_DIR/$INSTALLER_LINUX"
tar -czf - -C "$BUILD_DIR/installer-content" . >> "$BUILD_DIR/$INSTALLER_LINUX"
chmod +x "$BUILD_DIR/$INSTALLER_LINUX"
rm -rf "$BUILD_DIR/installer-content" "$BUILD_DIR/installer-header.sh"
echo "  Created: $INSTALLER_LINUX ($(du -h "$BUILD_DIR/$INSTALLER_LINUX" | cut -f1))"

# ── Build Windows Installer (NSIS + fallback) ────────────────────────────────
echo ""
echo "--- Windows Installer (.exe + .nsi) ---"
INSTALLER_WIN="forgepilot-v$VERSION-win-x64.exe"

# Create NSIS script
mkdir -p "$BUILD_DIR/installer-payload"
cp -r --parents "${SOURCE_FILES[@]}" "$BUILD_DIR/installer-payload/" 2>/dev/null || {
  tar -c "${SOURCE_FILES[@]}" | tar -x -C "$BUILD_DIR/installer-payload/"
}
cp "$BUILD_DIR/forgepilot.bat" "$BUILD_DIR/installer-payload/forgepilot.bat"
cp README.md "$BUILD_DIR/installer-payload/"
cp LICENSE "$BUILD_DIR/installer-payload/"

cat > "$BUILD_DIR/forgepilot.nsi" << 'NSIS_SCRIPT'
; ForgePilot Windows Installer (NSIS)
; Compile: makensis forgepilot.nsi

!define PRODUCT_NAME "ForgePilot"
!define PRODUCT_VERSION "1.0.0"
!define PRODUCT_PUBLISHER "ForgePilot"
!define PRODUCT_WEB_SITE "https://forgepilot.dev"
!define PRODUCT_DIR_REGKEY "Software\Microsoft\Windows\CurrentVersion\App Paths\forgepilot.bat"
!define PRODUCT_UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${PRODUCT_NAME}"
!define PRODUCT_UNINST_ROOT_KEY "HKLM"

SetCompressor lzma
RequestExecutionLevel admin

Name "${PRODUCT_NAME} ${PRODUCT_VERSION}"
OutFile "forgepilot-v${PRODUCT_VERSION}-win-x64.exe"
InstallDir "$PROGRAMFILES64\ForgePilot"
InstallDirRegKey HKLM "${PRODUCT_DIR_REGKEY}" ""
ShowInstDetails show
ShowUnInstDetails show

; Files to install
Section "ForgePilot" SEC01
  SetOutPath "$INSTDIR"
  File /r "installer-payload\*.*"

  ; Create launcher
  SetOutPath "$INSTDIR"
  File "forgepilot.bat"

  ; Add to PATH
  Push "$INSTDIR"
  Call AddToPath

  ; Create shortcuts
  CreateDirectory "$SMPROGRAMS\ForgePilot"
  CreateShortCut "$SMPROGRAMS\ForgePilot\ForgePilot CLI.lnk" "$INSTDIR\forgepilot.bat"
  CreateShortCut "$SMPROGRAMS\ForgePilot\Uninstall.lnk" "$INSTDIR\uninstall.exe"
  CreateShortCut "$DESKTOP\ForgePilot.lnk" "$INSTDIR\forgepilot.bat"
SectionEnd

; Uninstaller
Section -AdditionalIcons
  WriteIniStr "$INSTDIR\${PRODUCT_NAME}.url" "InternetShortcut" "URL" "${PRODUCT_WEB_SITE}"
  WriteUninstaller "$INSTDIR\uninstall.exe"
  WriteRegStr HKLM "${PRODUCT_DIR_REGKEY}" "" "$INSTDIR\forgepilot.bat"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "DisplayName" "$(^Name)"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "UninstallString" "$INSTDIR\uninstall.exe"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "DisplayVersion" "${PRODUCT_VERSION}"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "Publisher" "${PRODUCT_PUBLISHER}"
SectionEnd

Section Uninstall
  Delete "$INSTDIR\${PRODUCT_NAME}.url"
  Delete "$INSTDIR\uninstall.exe"
  RMDir /r "$INSTDIR"
  RMDir /r "$SMPROGRAMS\ForgePilot"

  ; Remove from PATH
  Push "$INSTDIR"
  Call un.RemoveFromPath

  DeleteRegKey ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}"
  DeleteRegKey HKLM "${PRODUCT_DIR_REGKEY}"
SectionEnd

; ── PATH manipulation functions ──────────────────────────────────────────────
Function AddToPath
  Exch $0
  Push $1
  Push $2
  ReadRegStr $1 HKCU "Environment" "PATH"
  StrCpy $2 $1
  DetailPrint "Adding to PATH: $0"
  StrCmp $2 "" AddPath
  StrCpy $2 "$1;$0"
  Goto AddPathCont
AddPath:
  StrCpy $2 "$0"
AddPathCont:
  WriteRegExpandStr HKCU "Environment" "PATH" $2
  SendMessage ${HWND_BROADCAST} ${WM_WININICHANGE} 0 "STR:Environment" /TIMEOUT=5000
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

Function RemoveFromPath
  Exch $0
  Push $1
  Push $2
  ReadRegStr $1 HKCU "Environment" "PATH"
  StrCpy $2 ""
  DetailPrint "Removing from PATH: $0"
  StrCmp $1 "" Done
  Push $1
  Push "$0;"
  Call un.StrStr
  Pop $1
  StrCmp $1 "" NoSemi
    Push $1
    Push "$0;"
    Call un.StrDel
    Pop $1
    Goto Write
NoSemi:
  Push $1
  Push ";$0"
  Call un.StrStr
  Pop $1
  StrCmp $1 "" NoEnd
    Push $1
    Push ";$0"
    Call un.StrDel
    Pop $1
    Goto Write
NoEnd:
  Push $1
  Push "$0"
  Call un.StrDel
  Pop $1
Write:
  StrCmp $1 "" WriteEmpty
  WriteRegExpandStr HKCU "Environment" "PATH" $1
  SendMessage ${HWND_BROADCAST} ${WM_WININICHANGE} 0 "STR:Environment" /TIMEOUT=5000
  Goto Done
WriteEmpty:
  DeleteRegValue HKCU "Environment" "PATH"
Done:
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

Function un.StrStr
  Exch $R1
  Exch
  Exch $R2
  Push $R3
  Push $R4
  Push $R5
  StrLen $R3 $R1
  StrCpy $R4 0
  StrLen $R5 $R2
  loop:
    StrCpy $R1 $R2 $R3 $R4
    StrCmp $R1 "" done
    StrCmp $R1 $R1 found
    IntOp $R4 $R4 + 1
    Goto loop
  found:
    StrCpy $R1 $R2 "" $R4
    IntOp $R4 $R4 + $R3
    Goto done2
  done:
    StrCpy $R1 ""
  done2:
    Pop $R5
    Pop $R4
    Pop $R3
    Pop $R2
    Exch $R1
FunctionEnd

Function un.StrDel
  Exch $R1
  Exch
  Exch $R2
  Push $R3
  Push $R4
  Push $R5
  StrLen $R3 $R1
  StrCpy $R4 0
  StrLen $R5 $R2
  loop:
    StrCpy $R1 $R2 $R3 $R4
    StrCmp $R1 "" done
    StrCmp $R1 $R1 found
    IntOp $R4 $R4 + 1
    Goto loop
  found:
    StrCpy $R2 $R2 $R4
    IntOp $R4 $R4 + $R3
    StrCpy $R1 $R2 "" $R4
    StrCpy $R2 $R2$R1
  done:
    Pop $R5
    Pop $R4
    Pop $R3
    Pop $R2
    Exch $R2
FunctionEnd
NSIS_SCRIPT

# Try to compile NSIS if possible, otherwise create SFX zip
if command -v makensis &>/dev/null; then
  echo "  Compiling NSIS installer..."
  cp "$BUILD_DIR/forgepilot.bat" "$BUILD_DIR/installer-payload/"
  cp README.md "$BUILD_DIR/installer-payload/"
  cp LICENSE "$BUILD_DIR/installer-payload/"
  cd "$BUILD_DIR"
  makensis forgepilot.nsi 2>&1 | grep -v "^$" | sed 's/^/    /'
  cd ..
  echo "  Created: $INSTALLER_WIN"
else
  echo "  Note: NSIS (makensis) not available on this system."
  echo "  Generating NSIS script for manual compilation on Windows."
  echo ""
  echo "  To compile on Windows:"
  echo "    1. Copy build/ to a Windows machine"
  echo "    2. Install NSIS from https://nsis.sourceforge.io"
  echo "    3. Run: makensis forgepilot.nsi"
  echo "    4. Output: forgepilot-v1.0.0-win-x64.exe"
  echo ""

  # Create .bat installer as fallback (simpler approach)
  echo "  Creating batch-based Windows installer as fallback..."
  cat > "$BUILD_DIR/install-windows.bat" << 'BAT_INSTALLER'
@echo off
setlocal enabledelayedexpansion
title ForgePilot v1.0.0 Installer
echo ========================================
echo  ForgePilot v1.0.0 Windows Installer
echo ========================================
echo.
echo Checking Node.js...
where node >nul 2>&1
if %ERRORLEVEL% neq 0 (
  echo ERROR: Node.js >= 18 not found.
  echo Download from: https://nodejs.org
  pause
  exit /b 1
)
node -e "process.exit(parseInt(process.version.slice(1))<18?1:0)"
if %ERRORLEVEL% neq 0 (
  echo ERROR: Node.js >= 18 required.
  pause
  exit /b 1
)
echo Node.js found: 
node --version
echo.
set "INSTALL_DIR=%PROGRAMFILES%\ForgePilot"
if not "%1"=="" set "INSTALL_DIR=%1"
echo Installing to: %INSTALL_DIR%
echo.
if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"
xcopy /E /I /Y "%~dp0\.." "%INSTALL_DIR%" >nul
echo.
echo Adding to PATH...
set "PATH=%PATH%;%INSTALL_DIR%"
setx PATH "%PATH%;%INSTALL_DIR%" >nul
echo.
echo Installation complete!
echo Run "forgepilot --version" to verify.
echo.
pause
BAT_INSTALLER
  echo "  Created: build/install-windows.bat (fallback installer)"
fi

rm -rf "$BUILD_DIR/installer-payload"

# ── Generate checksums ────────────────────────────────────────────────────────
echo ""
echo "--- Checksums ---"
SHA_FILE="release/checksums.sha256"
mkdir -p release
echo "# ForgePilot v$VERSION — SHA256 Checksums" > "$SHA_FILE"
echo "# Generated: $(date -u +"%Y-%m-%d %H:%M:%S UTC")" >> "$SHA_FILE"
echo "" >> "$SHA_FILE"

for f in "$BUILD_DIR"/*.tar.gz "$BUILD_DIR"/*.zip "$BUILD_DIR"/*.sh "$BUILD_DIR"/*.exe "$BUILD_DIR"/*.nsi; do
  if [ -f "$f" ]; then
    basename=$(basename "$f")
    sha=$(sha256sum "$f" | cut -d' ' -f1)
    printf "  %-55s %s\n" "$basename" "$sha"
    printf "%-55s %s\n" "$basename" "$sha" >> "$SHA_FILE"
  fi
done

# Copy artifacts to release/
echo ""
echo "--- Copying to release/ ---"
for f in "$BUILD_DIR"/*.tar.gz "$BUILD_DIR"/*.zip "$BUILD_DIR"/*.sh "$BUILD_DIR"/*.exe "$BUILD_DIR"/*.nsi "$BUILD_DIR"/*.bat; do
  if [ -f "$f" ]; then
    cp "$f" "release/"
    echo "  release/$(basename "$f")"
  fi
done

# Also copy to root for discoverability
cp "$BUILD_DIR"/*.tar.gz . 2>/dev/null || true

echo ""
echo "=== Build Complete ==="
echo ""
echo "Artifacts:"
for f in release/forgepilot-v*; do
  [ -f "$f" ] && echo "  $(du -h "$f" | cut -f1)  $f"
done
echo ""
echo "SHA256 checksums: release/checksums.sha256"
