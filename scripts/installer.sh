#!/usr/bin/env bash
set -euo pipefail

# ForgePilot Installer — TUI for low-technical-skill users
# Usage: bash <(curl -sSL https://forgepilot.dev/install.sh)

INSTALL_DIR="${INSTALL_DIR:-$HOME/forgepilot}"
FORGEPILOT_PKG="${FORGEPILOT_PKG:-forgepilot}"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'

check_deps() {
  local missing=0
  for cmd in node npm git curl; do
    if ! command -v "$cmd" &>/dev/null; then
      echo -e "${RED}✗${NC} $cmd is required but not installed."
      missing=1
    fi
  done
  if [ "$missing" = "1" ]; then
    echo -e "\n${YELLOW}Please install Node.js (v18+) from https://nodejs.org${NC}"
    exit 1
  fi
  echo -e "  ${GREEN}✓${NC} Node $(node --version) | npm $(npm --version)"
}

install_from_npm() {
  echo -e "\n${CYAN}Installing ForgePilot from npm...${NC}"
  npm install -g "$FORGEPILOT_PKG" 2>&1 || {
    echo -e "\n${YELLOW}npm package not found. Installing from GitHub...${NC}"
    install_from_github
    return
  }
  echo -e "\n${GREEN}✓ ForgePilot installed globally!${NC}"
  echo -e "  Run ${CYAN}forgepilot --version${NC} to verify."
}

install_from_github() {
  echo -e "${CYAN}Cloning ForgePilot from GitHub...${NC}"
  if [ -d "$INSTALL_DIR" ]; then
    echo -e "${YELLOW}Directory $INSTALL_DIR already exists. Updating...${NC}"
    cd "$INSTALL_DIR" && git pull --ff-only 2>/dev/null || true
  else
    git clone --depth 1 https://github.com/forgepilot/forgepilot.git "$INSTALL_DIR" 2>&1
  fi
  cd "$INSTALL_DIR"
  echo -e "${CYAN}Linking CLI globally...${NC}"
  npm link 2>/dev/null && echo -e "${GREEN}✓ CLI linked${NC}" || echo -e "${YELLOW}Could not link globally. Use node $INSTALL_DIR/cli/src/index.js${NC}"
  echo -e "\n${GREEN}✓ ForgePilot installed at $INSTALL_DIR${NC}"
}

run_demo() {
  echo -e "\n${CYAN}Starting ForgePilot demo...${NC}"
  cd "$INSTALL_DIR" 2>/dev/null
  node cli/src/index.js help
  echo -e "\n${YELLOW}Demo components:${NC}"
  node cli/src/index.js list agents
  echo -e "\n${GREEN}ForgePilot is ready to use!${NC}"
}

show_menu() {
  while true; do
    echo -e "\n${CYAN}═══════════════════════════════════════${NC}"
    echo -e "${CYAN}  ForgePilot Installer v1.0.0${NC}"
    echo -e "${CYAN}═══════════════════════════════════════${NC}"
    echo -e "  1) Install from npm (global)"
    echo -e "  2) Install from GitHub (source)"
    echo -e "  3) Run demo"
    echo -e "  4) Exit"
    echo -ne "\n${GREEN}Select option [1-4]:${NC} "
    read -r opt
    case "${opt:-4}" in
      1) install_from_npm;;
      2) install_from_github;;
      3) run_demo;;
      4) echo -e "\n${GREEN}¡Hasta luego!${NC}"; exit 0;;
      *) echo -e "${YELLOW}Opción inválida${NC}";;
    esac
  done
}

echo -e "${CYAN}═══════════════════════════════════════${NC}"
echo -e "${CYAN}  ForgePilot — Industrial Process Automation${NC}"
echo -e "${CYAN}═══════════════════════════════════════${NC}"
echo ""
check_deps
show_menu
