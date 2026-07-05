# Active Constraints — ForgePilot

## Code
- JavaScript (no TypeScript)
- CommonJS modules (no ESM)
- 0 npm dependencies in CLI
- Python 3.10+ for adapters

## Architecture
- Filesystem registry (no database)
- MCP: Node.js spawns Python subprocess
- Web: Express SPA (vanilla JS frontend)

## Naming
- Kebab-case for components
- PascalCase for Python classes
- camelCase for JS functions

## Process
- DevControl governance active
- Conventional Commits required
- PR requires CI green + 1 review
