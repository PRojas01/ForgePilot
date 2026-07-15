# ForgePilot — AI Tool Discovery & Injection

## Concepto

**ForgePilot** es una barra/dock nativo que permite a usuarios no técnicos descubrir herramientas de IA desde cualquier URL y ejecutarlas en cualquier proveedor de AI (Ollama local, OpenAI, Claude, Groq) — sin conocimiento técnico.

**Promesa**: "Un usuario coloca un link de GitHub o npm, y el sistema explora, descubre y despliega herramientas de IA automáticamente."

## Arquitectura

```
┌─────────────────────────────────────────────────────────────┐
│  Tauri Desktop App (Rust + WebView)                        │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Dock UI (90px barra vertical)                       │   │
│  │  ┌───┐ ┌───┐ ┌───┐ ┌───┐ ┌───┐ ┌───┐ ┌───┐ ┌───┐  │   │
│  │  │🤖 │ │⚡ │ │🔧 │ │🔌 │ │🪝 │ │🔁 │ │⚙️ │ │💬 │  │   │
│  │  │Age│ │Ski│ │Cmd│ │MCP│ │Hoo│ │Loo│ │Set│ │Cha│  │   │
│  │  └───┘ └───┘ └───┘ └───┘ └───┘ └───┘ └───┘ └───┘  │   │
│  │  Click icono → Panel lateral con lista herramientas │   │
│  │  URL bar en la parte inferior para agregar fuentes   │   │
│  └─────────────────────────────────────────────────────┘   │
│          │                                                 │
│          │  spawn() child process                         │
│          ▼                                                 │
│  ┌──────────────────┐                                      │
│  │  Node.js server  │  Express API (:3000)                 │
│  │  web/server.js   │  ├─ /api/registry/*                  │
│  │                  │  ├─ /api/explorer                    │
│  │                  │  ├─ /api/sync                        │
│  │                  │  └─ /api/registry/stats             │
│  └──────────────────┘                                      │
└─────────────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│  Component Registry (.forgepilot/)     │
│  ├─ registry.json (componentes persistidos) │
│  └─ discovery/candidates/               │
└─────────────────────────────────────────┘
```

## Sistema de discovery

### Fuentes por defecto (12)

| Nombre | URL | Tipo |
|--------|-----|------|
| aitmpl.com | github:davila7/claude-code-templates | GitHub |
| anthropic-skills | github:anthropics/skills | GitHub |
| anthropic-claude-code | github:anthropics/claude-code | GitHub |
| mcp-servers-npm | npm-search:mcp-server | NPM |
| mcp-servers-official | github:modelcontextprotocol/servers | GitHub |
| k-dense-scientific | github:K-Dense-AI/claude-scientific-skills | GitHub |
| superpowers | github:obra/superpowers | GitHub |
| wshobson-agents | github:wshobson/agents | GitHub |
| alirezarezvani-skills | github:alirezarezvani/claude-skills | GitHub |
| awesome-claude-commands | github:hesreallyhim/awesome-claude-code | GitHub |
| nerdychefs-skills | github:nerdychefsai/skill | GitHub |

### URL Explorer

El explorer (`components/explorer/index.js`) detecta el tipo de fuente automáticamente:
- **GitHub**: explora `.claude-plugin/<category>/*` extrae CLAUDE.md, config.json, README.md
- **npm**: busca en registry.npmjs.org, detecta keywords MCP/agent
- **URL genérica**: extrae links a repositorios conocidos

### Component Registry

Store persistente en `~/.forgepilot/registry.json`. Una vez agregado un componente, queda disponible permanentemente.

## UI Dock

Barra vertical de **90px de ancho** con:
- **Iconos de categoría**: 🤖 Agents, ⚡ Skills, 🔧 Commands, 🔌 MCPs, 🪝 Hooks, 🔁 Loops, ⚙️ Settings, 💬 Chat
- **Click en icono** → Panel lateral derecho con lista filtrable de herramientas
- **URL bar** en la parte inferior para escribir URLs de GitHub/npm
- **Provider selector** en la parte inferior: Ollama (local), OpenAI, Claude, Groq
- **Chat panel** desplegable con conversación con AI

## Comandos

```bash
# CLI
forgepilot web --port 3000    # Iniciar servidor web
forgepilot list agents         # Listar agentes
forgepilot explore <url>       # Explorar URL
forgepilot sync                # Sincronizar fuentes

# API
POST /api/explorer             # Explorar URL → componentes
GET  /api/registry             # Listar componentes
POST /api/sync                 # Sincronizar fuentes
GET  /api/sync/status           # Estado de fuentes
```

## Tech stack

- **Tauri v2** (Rust + WebKitGTK) — native desktop app
- **Node.js + Express** — web server (spawned as child process)
- **dock.html** — custom UI (no framework, vanilla JS)
- **discovery** — npm/GitHub/PyPI scanning + scoring
- **registry** — JSON-based persistent store

## Build

```bash
# Deps
npm install

# Build Tauri
cd src-tauri && npx tauri build

# Output
src-tauri/target/release/bundle/deb/ForgePilot_1.2.0_amd64.deb
src-tauri/target/release/bundle/rpm/ForgePilot-1.2.0-1.x86_64.rpm
src-tauri/target/release/forgepilot  # standalone binary
```