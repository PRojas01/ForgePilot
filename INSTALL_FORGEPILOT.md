# Instalacion multi-editor de ForgePilot

ForgePilot expone cinco superficies: CLI/web, MCP, skills, plugin de Claude Code y GPT Action HTTP. Todos los paths son relativos a la raiz de `ForgePilot`.

## Requisitos

- Node.js 18 o superior.
- Python 3 para los MCP internos.
- Dependencias Python del MCP usado (`fastmcp`, `httpx` para `components/mcps/forge-mcp/server.py`).
- Opcional: `FOUNDRYNET_API_KEY` para usar herramientas reales de FoundryNet Forge.

## Aplicacion local

CLI:

```bash
npm install
npm link
forgepilot version
forgepilot list mcps
forgepilot install mcps forge-mcp
```

Web/API:

```bash
PORT=3200 node web/server.js
```

Endpoints de lectura utiles:

- `GET http://localhost:3200/api/health`
- `GET http://localhost:3200/api/components`
- `GET http://localhost:3200/api/install/mcps/forge-mcp`

Las rutas de ejecucion usan `runGuard`. En produccion requieren `FORGEPILOT_ENABLE_RUN=1`; si defines `FORGEPILOT_RUN_TOKEN`, envia `Authorization: Bearer <token>`.

## MCP universal

El manifiesto raiz `.mcp.json` registra el servidor `forgepilot`:

```json
{
  "mcpServers": {
    "forgepilot": {
      "type": "stdio",
      "command": "node",
      "args": ["${CLAUDE_PROJECT_DIR:-.}/components/mcps/forge-mcp/server.js"]
    }
  }
}
```

El servidor representativo usado es `components/mcps/forge-mcp/server.js`, que levanta `server.py` y expone las tools de FoundryNet Forge.

## Claude Code

Opcion plugin:

1. Usa la carpeta `.claude-plugin/` como manifiesto del plugin local.
2. El plugin apunta a `./components/mcps/forge-mcp/server.js`, incluye comandos desde `./components/commands` y skills desde `./.claude/skills`.
3. Exporta `FOUNDRYNET_API_KEY` si necesitas llamar a la API real de Forge.

Opcion MCP directo:

1. Copia o referencia `.mcp.json` desde el proyecto.
2. Usa la skill `.claude/skills/forge-components/SKILL.md` para guiar discovery e instalacion con el CLI.

## Codex

El contenido esperado para `.codex/config.toml` es:

```toml
[mcp_servers.forgepilot]
command = "node"
args = ["components/mcps/forge-mcp/server.js"]
```

En esta sesion, `.codex/` esta montado como solo lectura y no permite escribir `config.toml`. Alternativa manual desde la raiz del proyecto:

```bash
codex mcp add forgepilot -- node components/mcps/forge-mcp/server.js
```

Usa `forgepilot list <category>` y `forgepilot install <category> <name>` para trabajar con componentes locales.

## opencode

El archivo `opencode.json` registra el MCP local de ForgePilot:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "forgepilot": {
      "type": "local",
      "command": ["node", "components/mcps/forge-mcp/server.js"],
      "cwd": ".",
      "enabled": true
    }
  }
}
```

En prompts de opencode, referencia el servidor como `forgepilot`.

## ChatGPT

ChatGPT Desktop: usa el connector MCP apuntando al manifiesto `.mcp.json` o al comando local `node components/mcps/forge-mcp/server.js`.

ChatGPT web / GPT Action:

1. Arranca la API local:
   ```bash
   PORT=3200 node web/server.js
   ```
2. Publica o tuneliza `http://localhost:3200` si el GPT necesita acceder desde la web.
3. Importa `chatgpt/openapi.yaml` como GPT Action.
4. Para rutas protegidas, configura autenticacion bearer con `FORGEPILOT_RUN_TOKEN`.

## VS Code / Cursor / Windsurf (Extension VSIX)

Una extension de panel lateral para descubrir, listar y ejecutar componentes de ForgePilot desde dentro del editor.

### Empaquetar

```bash
cd extension/
npm install -g @vscode/vsce
vsce package
# Genera forgepilot-1.2.0.vsix
```

### Instalar

```bash
# VS Code
code --install-extension forgepilot-1.2.0.vsix

# Cursor
cursor --install-extension forgepilot-1.2.0.vsix

# Windsurf
windsurf --install-extension forgepilot-1.2.0.vsix
```

### Configuracion

| Setting | Default | Descripcion |
|---------|---------|-------------|
| `forgepilot.projectPath` | `""` | Ruta absoluta al raiz de ForgePilot. Auto-detectada del workspace si vacio. |
| `forgepilot.runToken` | `""` | Token bearer para endpoints API protegidos. |
| `forgepilot.apiPort` | `3200` | Puerto del servidor web API local. |

### Seguridad

- La API web se conecta exclusivamente a `127.0.0.1`.
- Los tokens bearer se envian solo al servidor API local.
- No se recolecta telemetria ni analitica.

Ver `extension/README.md` para documentacion completa.

## Comandos de componentes

Categorias validas:

```bash
forgepilot list agents
forgepilot list skills
forgepilot list commands
forgepilot list mcps
forgepilot list hooks
forgepilot list settings
forgepilot list loops
forgepilot list actions
```

Instalacion:

```bash
forgepilot install <category> <name>
```

Discovery externo:

```bash
forgepilot discover
forgepilot discover review
forgepilot discover approve <id>
forgepilot discover reject <id>
```
